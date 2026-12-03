-- =====================================================================
-- 009 PM 요청 반영 (2026-12)
--  1. 신청 양식: 유형 2종(라이브세미나/웹심포지움), 행사 장소·대관 시간, 현장 지원 사유,
--     재송출 동의, 심화설문 문항(문항은행), 학술 구분(엠서클·관리자만 비학술)
--  2. 편성 달력: 4·5번 = 외부 플랫폼 단독 송출 슬롯(PM 신청 가능), 송출 플랫폼 관리
--  3. 메일 알림: mail_outbox 대기열(접수→관리자, 확정·조정·취소→PM, D-14 미기입 리마인드)
--     → Edge Function 'send-mail' 이 Resend 로 발송 (pg_cron 1분 주기)
--  4. 신청 건 수정 이력(application_history)
-- 008_admin_otp_fix.sql 실행 후 실행하세요. (재실행 가능)
-- =====================================================================

-- ---------- 1. 송출 플랫폼 ----------
create table if not exists public.platforms (
  id             bigint generated always as identity primary key,
  name           text not null unique,
  short          text not null default '',
  color          text not null default '#475569',
  logo_url       text not null default '',
  is_doctorville boolean not null default false,
  active         boolean not null default true,
  created_at     timestamptz not null default now()
);
create table if not exists public.slot_platforms (
  slot        smallint primary key check (slot in (4,5)),
  platform_id bigint references public.platforms(id) on delete set null
);
insert into public.platforms(name, short, color, is_doctorville)
  values ('닥터빌', 'DV', '#1D4ED8', true) on conflict (name) do nothing;
insert into public.slot_platforms(slot) values (4),(5) on conflict do nothing;
alter table public.platforms      enable row level security;
alter table public.slot_platforms enable row level security;
grant select, insert, update, delete on public.platforms, public.slot_platforms to authenticated;
drop policy if exists platforms_read  on public.platforms;
drop policy if exists platforms_admin on public.platforms;
drop policy if exists slotpf_read     on public.slot_platforms;
drop policy if exists slotpf_admin    on public.slot_platforms;
create policy platforms_read  on public.platforms      for select to authenticated using (true);
create policy platforms_admin on public.platforms      for all    to authenticated using (is_admin()) with check (is_admin());
create policy slotpf_read     on public.slot_platforms for select to authenticated using (true);
create policy slotpf_admin    on public.slot_platforms for all    to authenticated using (is_admin()) with check (is_admin());

-- ---------- 2. 신청 컬럼 ----------
alter table public.applications add column if not exists venue            text not null default '';
alter table public.applications add column if not exists rental_start     text not null default '';
alter table public.applications add column if not exists rental_end       text not null default '';
alter table public.applications add column if not exists onsite_support   boolean not null default false;
alter table public.applications add column if not exists onsite_reason    text not null default '';
alter table public.applications add column if not exists rebroadcast_ok   boolean not null default false;
alter table public.applications add column if not exists survey_questions jsonb not null default '[]'::jsonb;
alter table public.applications add column if not exists platform_id      bigint references public.platforms(id) on delete set null;
alter table public.applications add column if not exists reminded_at      timestamptz;

-- 기존 유형 정리: 줌/현장 라이브세미나 → 라이브세미나 (현장은 현장 지원으로 표시)
alter table public.applications drop constraint if exists applications_type_check;
alter table public.applications disable trigger user;
update public.applications set onsite_support = true,
       onsite_reason = case when onsite_reason = '' then '(기존 현장 라이브세미나)' else onsite_reason end
 where type = '현장 라이브세미나';
update public.applications set venue = 'zoom' where type = '줌 라이브세미나' and venue = '';
update public.applications set type = '라이브세미나' where type in ('줌 라이브세미나','현장 라이브세미나');
update public.applications a set platform_id = (select id from platforms where is_doctorville limit 1)
 where platform_id is null and slot <= 3;
alter table public.applications enable trigger user;
alter table public.applications add constraint applications_type_check check (type in ('라이브세미나','웹심포지움'));
alter table public.applications drop constraint if exists applications_rental_check;
alter table public.applications add constraint applications_rental_check
  check ((rental_start = '' or rental_start ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$') and (rental_end = '' or rental_end ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'));

-- ---------- 3. 심화설문 문항은행 ----------
create table if not exists public.survey_bank (
  id          bigint generated always as identity primary key,
  company     text not null,
  item        text not null,
  survey_type text not null check (survey_type in ('리뷰형','분석형','적용형')),
  question    text not null check (char_length(btrim(question)) between 2 and 500),
  created_by  uuid references auth.users(id) on delete set null,
  created_at  timestamptz not null default now(),
  unique (company, item, survey_type, question)
);
alter table public.survey_bank enable row level security;
grant select, insert, update, delete on public.survey_bank to authenticated;
drop policy if exists bank_read   on public.survey_bank;
drop policy if exists bank_insert on public.survey_bank;
drop policy if exists bank_admin  on public.survey_bank;
create policy bank_read   on public.survey_bank for select to authenticated using (is_admin() or company = my_company());
create policy bank_insert on public.survey_bank for insert to authenticated
  with check (created_by = auth.uid() and (is_admin() or company = my_company()));
create policy bank_admin  on public.survey_bank for all to authenticated using (is_admin()) with check (is_admin());

-- ---------- 4. 신청 보호 규칙 ----------
create or replace function public.applications_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare dv bigint;
begin
  -- 시스템 작업(리마인드 발송 표시 등)은 검사 생략
  if current_setting('app.system', true) = '1' then return new; end if;
  new.updated_at := now();
  if new.start_time <> '' and new.end_time <> '' and new.end_time <= new.start_time then
    raise exception '종료 시간은 시작 시간보다 늦어야 합니다.';
  end if;
  if new.rental_start <> '' and new.start_time <> ''
     and new.rental_start::time > (new.start_time::time - interval '3 hours') then
    raise exception '대관 시작 시간은 행사 시작 3시간 전(%) 이전이어야 합니다.', to_char(new.start_time::time - interval '3 hours', 'HH24:MI');
  end if;
  if new.rental_start <> '' and new.rental_end <> '' and new.rental_end <= new.rental_start then
    raise exception '대관 종료 시간은 대관 시작 시간보다 늦어야 합니다.';
  end if;
  -- 필수: 연제(공통), 행사명(웹심포지움). 기존 건은 해당 항목을 바꿀 때만 검사
  if tg_op = 'INSERT' or (new.topic, new.title, new.type) is distinct from (old.topic, old.title, old.type) then
    if btrim(new.topic) = '' then raise exception '연제를 입력해 주세요.'; end if;
    if new.type = '웹심포지움' and btrim(new.title) = '' then raise exception '웹심포지움은 행사명을 입력해 주세요.'; end if;
  end if;
  if btrim(new.title) = '' then new.title := new.topic; end if;
  select id into dv from platforms where is_doctorville limit 1;

  if tg_op = 'INSERT' then
    new.slot_key := to_char(new.event_date, 'YYYY-MM-DD') || '_' || new.meal || '_' || new.slot;
    if extract(isodow from new.event_date) > 5 then raise exception '평일만 신청할 수 있습니다.'; end if;
    if new.slot <= 3 then new.platform_id := dv;
    elsif not is_admin() or new.platform_id is null then
      new.platform_id := (select platform_id from slot_platforms where slot = new.slot);
    end if;
    if not is_admin() then
      if my_company() is null then raise exception '세미나를 신청할 수 없는 계정입니다.'; end if;
      if new.event_date < current_date then raise exception '지난 날짜는 신청할 수 없습니다.'; end if;
      if my_company() <> '엠서클' then new.acad := '학술'; end if;
      new.user_id := auth.uid();
      new.company := my_company();
      new.status := 'req';
      new.admin_registered := false;
      new.adjust_note := '';
      new.vendor_id := null;
      new.progress := '진행예정';  new.survey_status := '';
      new.reminded_at := null;
      select name into new.applicant from profiles where id = auth.uid();
    else
      new.user_id := coalesce(new.user_id, auth.uid());
      new.admin_registered := true;
      if coalesce(new.applicant, '') = '' then select name into new.applicant from profiles where id = auth.uid(); end if;
    end if;
  elsif tg_op = 'UPDATE' then
    if not is_admin() then
      if my_company() is null or old.company is distinct from my_company() then raise exception '세미나를 수정할 수 없는 계정입니다.'; end if;
      if (to_jsonb(new) - 'progress' - 'updated_at') = (to_jsonb(old) - 'progress' - 'updated_at') then
        return new;
      end if;
      if old.status not in ('req','adj') or old.admin_registered then
        raise exception '검토 중이거나 확정된 신청은 수정할 수 없습니다. 운영팀에 문의하세요.';
      end if;
      if my_company() <> '엠서클' then new.acad := old.acad; end if;
      new.status := 'req';
      new.company := old.company;  new.user_id := old.user_id;  new.applicant := old.applicant;
      new.admin_registered := old.admin_registered;  new.adjust_note := old.adjust_note;
      new.event_date := old.event_date;  new.meal := old.meal;  new.slot := old.slot;  new.slot_key := old.slot_key;
      new.vendor_id := old.vendor_id;  new.platform_id := old.platform_id;  new.reminded_at := old.reminded_at;
      new.survey_status := old.survey_status;  new.progress := old.progress;
    end if;
  end if;
  return new;
end $$;

-- 문항은행: 회원이 넣는 문항은 자기 회사로 고정
create or replace function public.survey_bank_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.question := btrim(new.question); new.item := btrim(new.item);
  if not is_admin() then new.company := my_company(); end if;
  new.created_by := auth.uid();
  return new;
end $$;
drop trigger if exists survey_bank_guard on public.survey_bank;
create trigger survey_bank_guard before insert on public.survey_bank for each row execute function public.survey_bank_guard();

-- ---------- 5. 수정 이력 ----------
create table if not exists public.application_history (
  id             bigint generated always as identity primary key,
  application_id uuid,
  slot_key       text not null default '',
  actor          uuid,
  actor_name     text not null default '',
  action         text not null check (action in ('insert','update','delete','admin')),
  changes        jsonb not null default '{}'::jsonb,
  created_at     timestamptz not null default now()
);
create index if not exists app_history_app_idx on public.application_history(application_id, created_at desc);
alter table public.application_history enable row level security;
grant select on public.application_history to authenticated;
drop policy if exists history_admin on public.application_history;
create policy history_admin on public.application_history for select to authenticated using (is_admin());

create or replace function public.jsonb_diff(o jsonb, n jsonb, skip text[]) returns jsonb
language sql immutable as $$
  select coalesce(jsonb_object_agg(k, jsonb_build_array(o->k, n->k)), '{}'::jsonb)
  from (select jsonb_object_keys(coalesce(o,'{}'::jsonb) || coalesce(n,'{}'::jsonb)) k) s
  where not (k = any(skip)) and (o->k) is distinct from (n->k);
$$;

create or replace function public.applications_history() returns trigger
language plpgsql security definer set search_path = public as $$
declare who text; d jsonb; sk text[] := array['updated_at','reminded_at'];
begin
  select coalesce(nullif(name,''), login_id) into who from profiles where id = auth.uid();
  who := coalesce(who, case when auth.uid() is null then '시스템' else '' end);
  if tg_op = 'INSERT' then
    insert into application_history(application_id, slot_key, actor, actor_name, action, changes)
    values (new.id, new.slot_key, auth.uid(), who, 'insert', jsonb_diff('{}'::jsonb, to_jsonb(new), sk || array['id','created_at']));
  elsif tg_op = 'UPDATE' then
    d := jsonb_diff(to_jsonb(old), to_jsonb(new), sk);
    if d <> '{}'::jsonb then
      insert into application_history(application_id, slot_key, actor, actor_name, action, changes)
      values (new.id, new.slot_key, auth.uid(), who, 'update', d);
    end if;
  else
    insert into application_history(application_id, slot_key, actor, actor_name, action, changes)
    values (old.id, old.slot_key, auth.uid(), who, 'delete', jsonb_diff(to_jsonb(old), '{}'::jsonb, sk || array['id','created_at']));
  end if;
  return null;
end $$;
drop trigger if exists applications_history on public.applications;
create trigger applications_history after insert or update or delete on public.applications
  for each row execute function public.applications_history();

create or replace function public.admin_history() returns trigger
language plpgsql security definer set search_path = public as $$
declare who text; d jsonb; sk text;
begin
  select coalesce(nullif(name,''), login_id) into who from profiles where id = auth.uid();
  d := jsonb_diff(case when tg_op = 'UPDATE' then to_jsonb(old) else '{}'::jsonb end, to_jsonb(new), array['updated_at','application_id']);
  if d <> '{}'::jsonb then
    select slot_key into sk from applications where id = new.application_id;
    insert into application_history(application_id, slot_key, actor, actor_name, action, changes)
    values (new.application_id, coalesce(sk,''), auth.uid(), coalesce(who,'시스템'), 'admin', d);
  end if;
  return null;
end $$;
drop trigger if exists application_admin_history on public.application_admin;
create trigger application_admin_history after insert or update on public.application_admin
  for each row execute function public.admin_history();

-- ---------- 6. 메일 대기열 ----------
create table if not exists public.mail_outbox (
  id         bigint generated always as identity primary key,
  to_email   text not null,
  subject    text not null,
  html       text not null,
  kind       text not null default '',
  slot_key   text not null default '',
  tries      int not null default 0,
  error      text not null default '',
  sent_at    timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists mail_outbox_pending_idx on public.mail_outbox(created_at) where sent_at is null;
alter table public.mail_outbox enable row level security;
grant select on public.mail_outbox to authenticated;
drop policy if exists outbox_admin on public.mail_outbox;
create policy outbox_admin on public.mail_outbox for select to authenticated using (is_admin());

create or replace function public.mail_html(head text, body text) returns text
language sql immutable as $$
  select '<div style="font-family:''Apple SD Gothic Neo'',''Malgun Gothic'',sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#1f2937">'
      || '<h2 style="margin:0 0 14px;color:#0f2a5c;font-size:19px">' || head || '</h2>'
      || body
      || '<p style="margin:20px 0 0;font-size:13px"><a href="https://doctorville.github.io/doctorville-seminar/" style="color:#1d4ed8">닥터빌 세미나 신청 사이트 열기</a></p>'
      || '<p style="margin:16px 0 0;font-size:12px;color:#9ca3af">엠서클 닥터빌 · 세미나 신청 관리 시스템 (발신 전용)</p></div>';
$$;
create or replace function public.mail_rows(rows text[][]) returns text
language sql immutable as $$
  select '<table style="border-collapse:collapse;width:100%;font-size:14px">'
      || string_agg('<tr><th style="text-align:left;padding:6px 8px;background:#eef3fb;border:1px solid #d6e0f0;width:110px;font-weight:600">'
                    || replace(replace(rows[i][1],'<','&lt;'),'>','&gt;') || '</th><td style="padding:6px 8px;border:1px solid #d6e0f0">'
                    || replace(replace(coalesce(rows[i][2],''),'<','&lt;'),'>','&gt;') || '</td></tr>', '')
      || '</table>'
  from generate_subscripts(rows, 1) i;
$$;
create or replace function public.app_mail_rows(a applications) returns text
language sql stable as $$
  select mail_rows(array[
    array['일정', label_slot(a.event_date, a.meal, a.slot) || case when a.start_time <> '' then ' ' || a.start_time || '~' || a.end_time else '' end],
    array['회사', a.company], array['유형', a.type || ' · ' || a.mode],
    array['행사명', a.title], array['연제', a.topic], array['신청자', a.applicant]]);
$$;

create or replace function public.applications_mail() returns trigger
language plpgsql security definer set search_path = public as $$
declare owner_mail text; owner_role text; head text; msg text;
begin
  if tg_op = 'INSERT' then
    if not new.admin_registered then
      insert into mail_outbox(to_email, subject, html, kind, slot_key)
      select p.email, '[닥터빌] 세미나 신청 접수 · ' || label_slot(new.event_date, new.meal, new.slot),
             mail_html('새 세미나 신청이 접수되었습니다', '<p style="font-size:14px">관리자 사이트에서 검토해 주세요.</p>' || app_mail_rows(new)),
             'new', new.slot_key
      from profiles p where p.role = 'admin' and p.status = 'active' and p.email like '%_@_%';
    end if;
    return null;
  end if;
  if tg_op = 'UPDATE' then
    select email, role into owner_mail, owner_role from profiles where id = new.user_id;
  else
    select email, role into owner_mail, owner_role from profiles where id = old.user_id;
  end if;
  if coalesce(owner_role,'') = 'admin' or coalesce(owner_mail,'') not like '%_@_%' then return null; end if;

  if tg_op = 'DELETE' then
    if is_admin() then
      insert into mail_outbox(to_email, subject, html, kind, slot_key)
      values (owner_mail, '[닥터빌] 세미나 신청 취소 안내 · ' || label_slot(old.event_date, old.meal, old.slot),
              mail_html('신청하신 세미나가 취소되었습니다', '<p style="font-size:14px">자세한 내용은 닥터빌 운영팀에 문의해 주세요.</p>' || app_mail_rows(old)), 'cancel', old.slot_key);
    end if;
    return null;
  end if;

  if new.status is distinct from old.status and new.status in ('ok','adj') then
    head := case new.status when 'ok' then '신청하신 세미나가 확정되었습니다' else '신청하신 세미나에 조정이 필요합니다' end;
    msg := case when new.adjust_note <> '' then '<p style="font-size:14px;background:#fff7ed;border:1px solid #fed7aa;border-radius:8px;padding:10px">안내: ' || replace(replace(new.adjust_note,'<','&lt;'),'>','&gt;') || '</p>' else '' end;
    insert into mail_outbox(to_email, subject, html, kind, slot_key)
    values (owner_mail, '[닥터빌] 세미나 ' || status_label(new.status) || ' 안내 · ' || label_slot(new.event_date, new.meal, new.slot),
            mail_html(head, msg || app_mail_rows(new)), new.status, new.slot_key);
  end if;
  if new.progress is distinct from old.progress and new.progress = '취소' then
    insert into mail_outbox(to_email, subject, html, kind, slot_key)
    values (owner_mail, '[닥터빌] 세미나 취소 안내 · ' || label_slot(new.event_date, new.meal, new.slot),
            mail_html('세미나 진행이 취소로 변경되었습니다', app_mail_rows(new)), 'cancel', new.slot_key);
  end if;
  return null;
end $$;
drop trigger if exists applications_mail on public.applications;
create trigger applications_mail after insert or update or delete on public.applications
  for each row execute function public.applications_mail();

-- D-14 미기입 리마인드: 빈칸 또는 '미정'·'TBD' 기재 항목
create or replace function public.is_blank(v text) returns boolean
language sql immutable as $$ select btrim(coalesce(v,'')) = '' or btrim(v) ~* '^(미정|tbd|tba|-|추후|미확정)$' or v ~ '미정'; $$;

create or replace function public.missing_items(a applications) returns text[]
language plpgsql stable as $$
declare m text[] := '{}'; s jsonb; n int := 0; has_chair boolean := false;
begin
  if is_blank(a.topic) then m := array_append(m, '연제'::text); end if;
  if a.type = '웹심포지움' and is_blank(a.title) then m := array_append(m, '행사명'::text); end if;
  if is_blank(a.start_time) or is_blank(a.end_time) then m := array_append(m, '진행 시간'::text); end if;
  if is_blank(a.category) then m := array_append(m, '카테고리'::text); end if;
  if is_blank(a.lead_item) and is_blank(a.item) then m := array_append(m, '품목'::text); end if;
  if is_blank(a.venue) then m := array_append(m, '행사 장소'::text); end if;
  if is_blank(a.pm) then m := array_append(m, '담당PM'::text); end if;
  for s in select * from jsonb_array_elements(a.speakers) loop
    if s->>'role' = 'chair' or (s->>'chair')::boolean is true then has_chair := true; end if;
    if coalesce(s->>'role','') <> 'chair' then n := n + 1; end if;
    if is_blank(s->>'spk') or is_blank(s->>'aff') then
      m := array_append(m, (case when s->>'role' = 'chair' then '좌장 성명·소속' else '연자 성명·소속' end)::text);
    elsif a.type = '웹심포지움' and coalesce(s->>'role','') <> 'chair' and is_blank(s->>'topic') then
      m := array_append(m, '연자별 주제'::text);
    end if;
  end loop;
  if n = 0 then m := array_append(m, '연자'::text); end if;
  if a.type = '웹심포지움' and not has_chair then m := array_append(m, '좌장'::text); end if;
  if a.survey_on and a.survey <> '인식형' and (jsonb_array_length(a.survey_questions) = 0
      or exists (select 1 from jsonb_array_elements_text(a.survey_questions) q where is_blank(q))) then
    m := array_append(m, '심화설문 문항'::text);
  end if;
  return array(select distinct x from unnest(m) x);
end $$;

create or replace function public.enqueue_reminders() returns int
language plpgsql security definer set search_path = public as $$
declare a applications; miss text[]; em text; rl text; cnt int := 0;
begin
  perform set_config('app.system', '1', true);
  for a in select * from applications
            where event_date between current_date and current_date + 14
              and reminded_at is null and progress not in ('취소','진행완료') loop
    miss := missing_items(a);
    if array_length(miss, 1) is null then continue; end if;
    select email, role into em, rl from profiles where id = a.user_id;
    if coalesce(rl,'') <> 'admin' and coalesce(em,'') like '%_@_%' then
      insert into mail_outbox(to_email, subject, html, kind, slot_key)
      values (em, '[닥터빌] 세미나 행사 정보 작성 요청 · ' || label_slot(a.event_date, a.meal, a.slot),
              mail_html('행사 정보 중 아직 작성되지 않은 항목이 있습니다',
                '<p style="font-size:14px">행사 14일 전 기준으로 아래 항목이 비어 있거나 ‘미정’으로 되어 있습니다. 신청 사이트에서 작성해 주세요.</p>'
                || '<p style="font-size:14px;background:#fff7ed;border:1px solid #fed7aa;border-radius:8px;padding:10px"><b>미기입 항목:</b> ' || array_to_string(miss, ', ') || '</p>'
                || app_mail_rows(a)), 'remind', a.slot_key);
      cnt := cnt + 1;
    end if;
    update applications set reminded_at = now() where id = a.id;
  end loop;
  return cnt;
end $$;
revoke all on function public.enqueue_reminders() from public, anon, authenticated;

-- 외주사 조회: 장소는 신청서의 행사 장소(대관 시간 포함) 우선
create or replace function public.vendor_seminars()
returns table (
  slot_key text, event_date date, meal text, slot smallint, status text, acad text, type text, mode text,
  category text, lead_item text, item text, title text, topic text, speakers jsonb, recruit integer,
  survey_on boolean, survey text, pm text, company text, adjust_note text,
  start_time text, end_time text, progress text, survey_status text,
  time_text text, cid text, channel text, place text, manager text, pm_internal text, survey_dist text, replay text,
  updated_at timestamptz)
language sql stable security definer set search_path = public as $$
  select a.slot_key, a.event_date, a.meal, a.slot, a.status, a.acad, a.type, a.mode,
         a.category, a.lead_item, a.item, a.title, a.topic, a.speakers, a.recruit,
         a.survey_on, a.survey, a.pm, a.company, a.adjust_note,
         a.start_time, a.end_time, a.progress, a.survey_status,
         coalesce(d.time_text,''), coalesce(d.cid,''), coalesce(d.channel,''),
         coalesce(nullif(a.venue || case when a.rental_start <> '' then '(' || a.rental_start || '~' || a.rental_end || ')' else '' end, ''), d.place, ''),
         coalesce(d.manager,''), coalesce(d.pm_internal,''), coalesce(d.survey_dist,''), coalesce(d.replay,''), a.updated_at
  from applications a left join application_admin d on d.application_id = a.id
  where my_vendor() is not null and a.vendor_id = my_vendor()
  order by a.event_date, a.meal desc, a.slot;
$$;
