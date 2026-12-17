-- =====================================================================
-- 017 신청서 → 구글 시트 '(닥터빌) 2026 웨비나 편성 및 DB' 자동 추가 (2026-12-17)
--  - PM이 신청 사이트에서 새로 신청하면(관리자 등록 제외) 해당 연도 시트 '(YYYY)' 맨 아래에 한 줄 추가
--  - 구글 시트 쪽은 Apps Script 웹 앱(doPost)이 받아서 기록 (tools/sheet-sync/Code.gs)
--  - 웹 앱 주소·토큰은 저장소에 올리지 않고 sheet_sync_config 에만 저장 (SQL 편집기에서 입력)
--  - 실패하면 10분마다 다시 보냄(최대 5회). 기록은 sheet_outbox (관리자 조회 가능)
-- 016 실행 후 실행하세요. (재실행 가능)
-- =====================================================================
create table if not exists public.sheet_sync_config (
  id int primary key default 1 check (id = 1),
  url text not null default '',
  token text not null default '',
  enabled boolean not null default false,
  updated_at timestamptz not null default now()
);
alter table public.sheet_sync_config enable row level security;   -- 정책 없음: 화면·API에서 읽을 수 없음
insert into public.sheet_sync_config(id) values (1) on conflict do nothing;

create table if not exists public.sheet_outbox (
  id bigserial primary key,
  application_id uuid,
  slot_key text not null default '',
  payload jsonb not null,
  request_id bigint,
  status int,
  result text not null default '',
  tries int not null default 0,
  done boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.sheet_outbox enable row level security;
drop policy if exists sheet_outbox_admin on public.sheet_outbox;
create policy sheet_outbox_admin on public.sheet_outbox for select to authenticated using (is_admin());

-- 연자 → 시트 '강사명(소속)' 칸 형식 (좌장: 이름(소속) / 연자: 이름(소속), …)
create or replace function public.sheet_speakers(sp jsonb) returns text
language sql immutable as $$
  with x as (
    select coalesce(case when s->>'role' = 'chair' then '좌장' else nullif(s->>'topic','') end, '연자') as role,
           trim(coalesce(s->>'spk','')) || case when coalesce(s->>'aff','') <> '' then '(' || (s->>'aff') || ')' else '' end as who,
           ord
    from jsonb_array_elements(coalesce(sp,'[]'::jsonb)) with ordinality t(s, ord)
    where trim(coalesce(s->>'spk','') || coalesce(s->>'aff','')) <> ''
  ), g as (
    select role, string_agg(who, ', ' order by ord) as names, min(ord) as o from x group by role
  )
  select coalesce(string_agg(role || ': ' || names, E'\n' order by case role when '사회' then 0 when '좌장' then 1 when '연자' then 2 else 3 end, o), '') from g
$$;

create or replace function public.sheet_payload(a public.applications) returns jsonb
language sql stable set search_path = public as $$
  select jsonb_build_object(
    'date', to_char(a.event_date, 'YYYY-MM-DD'),
    'slot_key', a.slot_key,
    'fields', jsonb_build_object(
      '상태', '가예약',
      '일시', to_char(a.event_date, 'YYYY-MM-DD'),
      '시간', a.start_time,
      '유형', case when a.type = '웹심포지움' then '웹심포지엄' else '라이브세미나' end,
      '송출형태', case a.mode when '생방송' then '라이브' when '녹화' then '사전녹화' else a.mode end,
      '구분', case when a.company in ('대웅제약','대웅바이오','디엔컴퍼니','한올바이오') then '내부' else '외부' end,
      '회사', a.company,
      '카테고리', a.category,
      '리드 품목', a.lead_item,
      '품목', replace(a.item, ', ', '/'),
      '행사명', a.title,
      '연제', a.topic,
      '강사명(소속)', sheet_speakers(a.speakers),
      '장소', case when a.venue in ('', 'zoom') then a.venue
                  else a.venue || case when a.rental_start <> '' then '(' || a.rental_start || '~' || a.rental_end || ')' else '' end end,
      'PM', a.pm,
      '설문 유형', case when a.survey_on then a.survey else '' end
    )
  )
$$;

-- 보내기 (pg_net, 응답을 기다리지 않음)
create or replace function public.sheet_send(p_id bigint) returns void
language plpgsql security definer set search_path = public as $$
declare c record; o record; rid bigint;
begin
  select * into c from sheet_sync_config where id = 1;
  if c is null or not c.enabled or c.url = '' then return; end if;
  select * into o from sheet_outbox where id = p_id and not done;
  if o is null then return; end if;
  rid := net.http_post(
    url := c.url,
    body := o.payload || jsonb_build_object('token', c.token, 'id', 'dv-' || o.id),
    headers := '{"Content-Type":"application/json"}'::jsonb,
    timeout_milliseconds := 20000);
  update sheet_outbox set request_id = rid, tries = tries + 1, updated_at = now() where id = p_id;
end $$;
revoke all on function public.sheet_send(bigint) from public, anon, authenticated;

create or replace function public.applications_sheet_sync() returns trigger
language plpgsql security definer set search_path = public as $$
declare oid bigint;
begin
  if new.admin_registered then return null; end if;
  insert into sheet_outbox(application_id, slot_key, payload) values (new.id, new.slot_key, sheet_payload(new)) returning id into oid;
  begin
    perform sheet_send(oid);
  exception when others then
    update sheet_outbox set result = left(sqlerrm, 300) where id = oid;   -- 신청 저장은 막지 않음
  end;
  return null;
end $$;
drop trigger if exists applications_sheet_sync on public.applications;
create trigger applications_sheet_sync after insert on public.applications
  for each row execute function public.applications_sheet_sync();

-- 결과 확인 · 다시 보내기 (10분마다)
create or replace function public.sheet_outbox_flush() returns int
language plpgsql security definer set search_path = public as $$
declare o record; r record; n int := 0;
begin
  for o in select * from sheet_outbox where not done and tries < 5 order by id limit 50 loop
    r := null;
    if o.request_id is not null then
      select status_code, left(coalesce(content, error_msg, ''), 300) as body into r from net._http_response where id = o.request_id;
    end if;
    if r is not null and (r.status_code = 302 or (r.status_code = 200 and r.body like '%"ok":true%')) then
      update sheet_outbox set done = true, status = r.status_code, result = r.body, updated_at = now() where id = o.id;
    elsif r is not null or o.request_id is null or o.updated_at < now() - interval '30 minutes' then
      if r is not null then update sheet_outbox set status = r.status_code, result = r.body where id = o.id; end if;
      perform sheet_send(o.id);
      n := n + 1;
    end if;
  end loop;
  return n;
end $$;
revoke all on function public.sheet_outbox_flush() from public, anon, authenticated;

do $$ begin
  if exists (select 1 from cron.job where jobname = 'dv-sheet-sync') then perform cron.unschedule('dv-sheet-sync'); end if;
end $$;
select cron.schedule('dv-sheet-sync', '*/10 * * * *', $job$ select public.sheet_outbox_flush(); $job$);
