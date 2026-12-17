-- =====================================================================
-- 020 구글 시트 → 신청 사이트 반영 (2026-12-17)
--  - 매일 09:00(한국 시간) 자동 반영 + 관리자 달력의 '시트 반영' 버튼으로 수동 반영
--  - Apps Script 웹 앱에 {action:'export'} 요청 → 오늘 이후 일정 줄을 받아 새 일정만 관리자 등록으로 추가
--  - 이미 있는 일정은 건너뜀: 같은 CID / 같은 날짜·회사·행사명(공백·대소문자 무시) / 전에 시트에서 가져왔거나 사이트가 시트로 보낸 일정
--  - 시트에서 행사명이 바뀌는 경우('미정' → 실제 이름)를 위해 같은 날짜·회사의 일정 수가 시트 쪽이 더 많을 때만 그 차이만큼 추가
--  - 시트에서 가져온 일정(source='sheet')은 다시 시트로 보내지 않음. 메일·알림 없음
--  - 상태: 시트 '가예약' → 검토중, 그 외 → 확정 / 시트 '취소' → 진행 '취소'
--  - 기존 일정의 수정·취소는 반영하지 않음 (새 일정 추가만)
-- 019 실행 후 실행하세요. (재실행 가능)
-- =====================================================================
alter table public.applications add column if not exists source text not null default '';

-- 시트에서 온 일정은 시트로 다시 보내지 않음
create or replace function public.applications_sheet_sync() returns trigger
language plpgsql security definer set search_path = public as $$
declare oid bigint;
begin
  if new.source = 'sheet' then return null; end if;
  insert into sheet_outbox(application_id, slot_key, payload) values (new.id, new.slot_key, sheet_payload(new)) returning id into oid;
  begin
    perform sheet_send(oid);
  exception when others then
    update sheet_outbox set result = left(sqlerrm, 300) where id = oid;   -- 신청 저장은 막지 않음
  end;
  return null;
end $$;

-- 반영 기록
create table if not exists public.sheet_import_runs (
  id bigserial primary key,
  manual boolean not null default false,
  requested_by uuid,
  request_id bigint,
  status text not null default 'pending',          -- pending · done · error
  added int not null default 0,
  skipped int not null default 0,
  result jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  finished_at timestamptz
);
alter table public.sheet_import_runs enable row level security;
drop policy if exists sheet_import_runs_admin on public.sheet_import_runs;
create policy sheet_import_runs_admin on public.sheet_import_runs for select to authenticated using (is_admin());

-- 시트에서 가져온 일정 표시 (날짜|회사|행사명) — 사이트에서 이름을 고쳐도 다시 가져오지 않도록
create table if not exists public.sheet_import_seen (
  sig text primary key,
  slot_key text not null default '',
  created_at timestamptz not null default now()
);
alter table public.sheet_import_seen enable row level security;

create or replace function public.sheet_norm(t text) returns text
language sql immutable as $$ select lower(regexp_replace(coalesce(t, ''), '[\s\.\-_·,/()\[\]]', '', 'g')) $$;

-- 요청 보내기 (응답은 sheet_import_finish 에서 처리)
create or replace function public._sheet_import_start(p_manual boolean, p_by uuid) returns bigint
language plpgsql security definer set search_path = public as $$
declare c record; rid bigint; nid bigint;
begin
  select * into c from sheet_sync_config where id = 1;
  if c is null or not c.enabled or c.url = '' then raise exception '시트 연동이 설정되지 않았습니다.'; end if;
  -- 진행 중인 요청이 있으면 그대로 사용 (2분 이내)
  select id into nid from sheet_import_runs where status = 'pending' and created_at > now() - interval '2 minutes' order by id desc limit 1;
  if nid is not null then return nid; end if;
  update sheet_import_runs set status = 'error', result = jsonb_build_object('error', '응답 없음'), finished_at = now()
   where status = 'pending';
  rid := net.http_post(
    url := c.url,
    body := jsonb_build_object('token', c.token, 'action', 'export', 'today', to_char(now() at time zone 'Asia/Seoul', 'YYYY-MM-DD')),
    headers := '{"Content-Type":"application/json"}'::jsonb,
    timeout_milliseconds := 90000);
  insert into sheet_import_runs(manual, requested_by, request_id) values (p_manual, p_by, rid) returning id into nid;
  return nid;
end $$;
revoke all on function public._sheet_import_start(boolean, uuid) from public, anon, authenticated;

-- 받은 줄 등록
create or replace function public._sheet_import_rows(p_rows jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r jsonb; adm uuid; c int; sk text; got int; d date; a jsonb; aid uuid; v_sig text; cidv text; gk text; quota jsonb := '{}'::jsonb; left_n int;
        added int := 0; dup int := 0; nospace jsonb := '[]'::jsonb; list jsonb := '[]'::jsonb; failed jsonb := '[]'::jsonb;
begin
  select id into adm from profiles where role = 'admin' and status = 'active'
   order by (email = 'ojungin@mcircle.biz') desc nulls last, created_at limit 1;
  if adm is null then raise exception '관리자 계정이 없습니다.'; end if;
  -- 관리자 등록으로 처리 (메일·알림 없음)
  perform set_config('request.jwt.claim.sub', adm::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', adm, 'role', 'authenticated',
          'amr', json_build_array(json_build_object('method', 'otp')))::text, true);
  -- 같은 날짜·회사·(취소 여부)별로 시트 일정 수 - 사이트 일정 수 = 추가할 수 있는 수
  select coalesce(jsonb_object_agg(k, n), '{}'::jsonb) into quota from (
    select k, sum(n)::int as n from (
      select (e->>'date') || '|' || sheet_norm(e->>'company') || '|' || (coalesce(e->>'progress', '') = '취소')::text as k, 1 as n
        from jsonb_array_elements(coalesce(p_rows, '[]'::jsonb)) e
       where (e->>'date')::date >= (now() at time zone 'Asia/Seoul')::date
      union all
      select to_char(x.event_date, 'YYYY-MM-DD') || '|' || sheet_norm(x.company) || '|' || (coalesce(x.progress, '') = '취소')::text, -1
        from applications x where x.event_date >= (now() at time zone 'Asia/Seoul')::date
    ) t group by k) q;
  for r in select * from jsonb_array_elements(coalesce(p_rows, '[]'::jsonb)) loop
    d := (r->>'date')::date;
    if d < (now() at time zone 'Asia/Seoul')::date then continue; end if;
    v_sig := to_char(d, 'YYYY-MM-DD') || '|' || sheet_norm(r->>'company') || '|' || sheet_norm(r->>'title');
    cidv := coalesce(r->'adm'->>'cid', '');
    gk := (r->>'date') || '|' || sheet_norm(r->>'company') || '|' || (coalesce(r->>'progress', '') = '취소')::text;
    left_n := coalesce((quota->>gk)::int, 0);
    if left_n <= 0
       or exists (select 1 from sheet_import_seen where sheet_import_seen.sig = v_sig)
       or (cidv ~ '^\d+$' and exists (select 1 from application_admin where cid = cidv))
       or exists (select 1 from applications x where x.event_date = d
                    and sheet_norm(x.company) = sheet_norm(r->>'company') and sheet_norm(x.title) = sheet_norm(r->>'title'))
       or exists (select 1 from sheet_outbox o where o.payload->>'date' = r->>'date'
                    and sheet_norm(o.payload->'fields'->>'회사') = sheet_norm(r->>'company')
                    and sheet_norm(o.payload->'fields'->>'행사명') = sheet_norm(r->>'title')) then
      dup := dup + 1; continue;
    end if;
    got := null;
    for c in select x::int from jsonb_array_elements_text(r->'cand') x loop
      sk := to_char(d, 'YYYY-MM-DD') || '_' || (r->>'meal') || '_' || c;
      if not exists (select 1 from slot_locks where slot_key = sk) then got := c; exit; end if;
    end loop;
    if got is null then
      nospace := nospace || jsonb_build_object('date', r->>'date', 'company', r->>'company', 'title', r->>'title');
      continue;
    end if;
    begin
      insert into applications(event_date, meal, slot, company, user_id, applicant, status, acad, type, mode, category, lead_item, item, title, topic, speakers,
                               survey_on, survey, pm, start_time, end_time, venue, progress, source)
      values (d, r->>'meal', got, r->>'company', adm, coalesce(r->>'applicant', ''), r->>'status', '학술', r->>'type', r->>'mode', coalesce(r->>'category', ''),
              coalesce(r->>'lead_item', ''), coalesce(r->>'item', ''), r->>'title', coalesce(nullif(r->>'topic', ''), r->>'title'), coalesce(r->'speakers', '[]'::jsonb),
              coalesce(r->>'survey', '') <> '', coalesce(r->>'survey', ''), coalesce(r->>'pm', ''), coalesce(r->>'start_time', ''), '',
              coalesce(r->>'venue', ''), r->>'progress', 'sheet')
      returning id, slot_key into aid, sk;
      a := coalesce(r->'adm', '{}'::jsonb);
      insert into application_admin(application_id, cid, survey_dist, vendor, channel, manager, pm_internal)
      values (aid, coalesce(a->>'cid', ''), coalesce(a->>'survey_dist', ''), coalesce(a->>'vendor', ''), coalesce(a->>'channel', ''),
              coalesce(a->>'manager', ''), coalesce(a->>'pm_internal', ''))
      on conflict (application_id) do nothing;
    exception when others then
      failed := failed || jsonb_build_object('date', r->>'date', 'company', r->>'company', 'title', r->>'title', 'error', left(sqlerrm, 200));
      continue;
    end;
    insert into sheet_import_seen(sig, slot_key) values (v_sig, sk) on conflict do nothing;
    quota := jsonb_set(quota, array[gk], to_jsonb(left_n - 1));
    added := added + 1;
    list := list || jsonb_build_object('date', r->>'date', 'company', r->>'company', 'title', r->>'title', 'slot_key', sk);
  end loop;
  return jsonb_build_object('added', added, 'dup', dup, 'nospace', nospace, 'failed', failed, 'list', list);
end $$;
revoke all on function public._sheet_import_rows(jsonb) from public, anon, authenticated;

-- 응답 확인 → 등록
create or replace function public._sheet_import_finish() returns int
language plpgsql security definer set search_path = public as $$
declare run record; resp record; body jsonb; res jsonb; n int := 0;
begin
  for run in select * from sheet_import_runs where status = 'pending' order by id loop
    select status_code, content, error_msg into resp from net._http_response where id = run.request_id;
    if not found then
      if run.created_at < now() - interval '3 minutes' then
        update sheet_import_runs set status = 'error', result = jsonb_build_object('error', '응답 없음'), finished_at = now() where id = run.id;
      end if;
      continue;
    end if;
    begin
      body := resp.content::jsonb;
    exception when others then body := null;
    end;
    if resp.status_code <> 200 or body is null or coalesce((body->>'ok')::boolean, false) is not true then
      update sheet_import_runs set status = 'error', finished_at = now(),
        result = jsonb_build_object('error', coalesce(body->>'error', resp.error_msg, 'HTTP ' || resp.status_code::text, '응답 오류'))
       where id = run.id;
    else
      begin
        res := _sheet_import_rows(body->'rows');
        update sheet_import_runs set status = 'done', finished_at = now(), added = (res->>'added')::int, skipped = (res->>'dup')::int,
          result = res || jsonb_build_object('rows', jsonb_array_length(coalesce(body->'rows', '[]'::jsonb))) where id = run.id;
      exception when others then
        update sheet_import_runs set status = 'error', finished_at = now(), result = jsonb_build_object('error', left(sqlerrm, 300)) where id = run.id;
      end;
    end if;
    n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function public._sheet_import_finish() from public, anon, authenticated;

-- 관리자 화면용
create or replace function public.sheet_import_start() returns bigint
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception '관리자만 실행할 수 있습니다.'; end if;
  return _sheet_import_start(true, auth.uid());
end $$;
revoke all on function public.sheet_import_start() from public, anon;
grant execute on function public.sheet_import_start() to authenticated;

create or replace function public.sheet_import_check(p_id bigint) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r record;
begin
  if not is_admin() then raise exception '관리자만 실행할 수 있습니다.'; end if;
  perform _sheet_import_finish();
  select id, status, added, skipped, result, created_at, finished_at into r from sheet_import_runs where id = p_id;
  return to_jsonb(r);
end $$;
revoke all on function public.sheet_import_check(bigint) from public, anon;
grant execute on function public.sheet_import_check(bigint) to authenticated;

-- 매일 09:00(한국) = 00:00 UTC 요청, 매분 응답 확인
do $$ begin
  if exists (select 1 from cron.job where jobname = 'dv-sheet-import') then perform cron.unschedule('dv-sheet-import'); end if;
  if exists (select 1 from cron.job where jobname = 'dv-sheet-import-finish') then perform cron.unschedule('dv-sheet-import-finish'); end if;
end $$;
select cron.schedule('dv-sheet-import', '0 0 * * *', $job$ select public._sheet_import_start(false, null); $job$);
select cron.schedule('dv-sheet-import-finish', '* * * * *', $job$ select public._sheet_import_finish(); $job$);
