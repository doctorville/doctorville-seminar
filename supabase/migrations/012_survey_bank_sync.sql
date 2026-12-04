-- =====================================================================
-- 012 심화설문 문항은행 연동 (2026-12-04)
--  - 빌웨이 설문 관리자 문항은행 XML(clientId별)을 매일 08:00(KST) 통째로 갱신 → survey_bank_items
--  - 클라이언트 ID ↔ 제약사 연결(survey_clients): 1 = 대웅제약. 같은 제약사 회원만 해당 문항 조회
--  - PM이 새로 입력한 문항은 survey_bank(직접 입력 문항)에 저장 → 관리자 확인
--  - 수집 기록 survey_sync_log, 수집은 Edge Function 'sync-survey-bank'
-- 011 실행 후 실행하세요. (재실행 가능)
-- =====================================================================
create table if not exists public.survey_clients (
  client_id  int primary key,
  company    text not null unique,
  active     boolean not null default true,
  created_at timestamptz not null default now()
);
insert into public.survey_clients(client_id, company) values (1, '대웅제약') on conflict do nothing;

create table if not exists public.survey_bank_items (
  client_id   int not null references public.survey_clients(client_id) on delete cascade,
  item_id     int not null,
  group_id    int,
  subject     text not null,
  qtype       text not null default '',
  description text not null default '',
  active      boolean not null default true,
  synced_at   timestamptz not null default now(),
  primary key (client_id, item_id)
);
create index if not exists survey_bank_items_group_idx on public.survey_bank_items(client_id, group_id);

create table if not exists public.survey_sync_log (
  id         bigint generated always as identity primary key,
  client_id  int,
  ok         boolean not null,
  items      int not null default 0,
  message    text not null default '',
  created_at timestamptz not null default now()
);

alter table public.survey_clients    enable row level security;
alter table public.survey_bank_items enable row level security;
alter table public.survey_sync_log   enable row level security;
grant select, insert, update, delete on public.survey_clients to authenticated;
grant select on public.survey_bank_items, public.survey_sync_log to authenticated;

drop policy if exists sclients_read  on public.survey_clients;
drop policy if exists sclients_admin on public.survey_clients;
drop policy if exists sitems_read    on public.survey_bank_items;
drop policy if exists ssync_admin    on public.survey_sync_log;
create policy sclients_read  on public.survey_clients for select to authenticated using (is_admin() or company = my_company());
create policy sclients_admin on public.survey_clients for all to authenticated using (is_admin()) with check (is_admin());
create policy sitems_read on public.survey_bank_items for select to authenticated
  using (is_admin() or client_id in (select c.client_id from survey_clients c where c.company = my_company() and c.active));
create policy ssync_admin on public.survey_sync_log for select to authenticated using (is_admin());

-- 수집 결과 통째 교체 (Edge Function 이 service_role 로 호출)
create or replace function public.replace_survey_bank(p_client int, p_items jsonb) returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  delete from survey_bank_items where client_id = p_client;
  insert into survey_bank_items(client_id, item_id, group_id, subject, qtype, description, active, synced_at)
  select p_client, (x->>'id')::int, nullif(x->>'groupId','')::int, x->>'subject', coalesce(x->>'type',''),
         coalesce(x->>'description',''), coalesce((x->>'active')::boolean, true), now()
  from jsonb_array_elements(p_items) x
  where coalesce(x->>'subject','') <> ''
  on conflict (client_id, item_id) do nothing;
  get diagnostics n = row_count;
  insert into survey_sync_log(client_id, ok, items, message) values (p_client, true, n, '갱신 완료');
  return n;
end $$;
revoke all on function public.replace_survey_bank(int, jsonb) from public, anon, authenticated;
grant execute on function public.replace_survey_bank(int, jsonb) to service_role;

-- 직접 입력 문항(survey_bank): 품목·유형 없이도 저장 가능하도록 완화
alter table public.survey_bank drop constraint if exists survey_bank_survey_type_check;
alter table public.survey_bank add constraint survey_bank_survey_type_check check (survey_type in ('','인식형','리뷰형','분석형','적용형'));
alter table public.survey_bank add column if not exists slot_key text not null default '';

-- 매일 08:00(KST) = 23:00(UTC) 문항은행 갱신 (Edge Function 'sync-survey-bank')
select cron.unschedule(jobid) from cron.job where jobname = 'dv-survey-sync';
select cron.schedule('dv-survey-sync', '0 23 * * *', $job$
  select net.http_post(
    url := 'https://lzwbqgexdgtsoihsifke.supabase.co/functions/v1/sync-survey-bank',
    headers := jsonb_build_object('Content-Type','application/json',
      'Authorization','Bearer ' || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imx6d2JxZ2V4ZGd0c29paHNpZmtlIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTMwODAwOTgsImV4cCI6MjEwODY1NjA5OH0.kQb3Z28ZvAXysWdqlX4Y8qX01QFgH3oXpIi5nsrmgx4'),
    body := '{}'::jsonb,
    timeout_milliseconds := 60000);
$job$);
