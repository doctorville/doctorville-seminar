-- =====================================================================
-- 014 신청 필수값 · 심층 피드백 문항 품목 그룹 (2026-12-08)
--  - PM 신청 필수: 품목, 질환 카테고리, 모집 인원, 담당 PM, 진행 시간 (연자·좌장은 선택)
--  - 문항은행 그룹(groupId) ↔ 품목 연결: survey_bank_groups
--    · 사내 PC 수집 프로그램이 설문 관리자의 그룹 이름을 함께 보내면 name 에 기록
--    · 관리자가 '심층 피드백 문항' 화면에서 품목(item)을 지정하면 그 이름으로 묶어서 표시
-- 013 실행 후 실행하세요. (재실행 가능)
-- =====================================================================
create or replace function public.applications_req_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if current_setting('app.system', true) = '1' or is_admin() then return new; end if;
  if tg_op = 'INSERT' or (new.lead_item, new.item, new.category, new.recruit, new.pm, new.start_time, new.end_time)
       is distinct from (old.lead_item, old.item, old.category, old.recruit, old.pm, old.start_time, old.end_time) then
    if btrim(coalesce(new.lead_item,'')) = '' and btrim(coalesce(new.item,'')) = '' then raise exception '품목을 입력해 주세요.'; end if;
    if btrim(coalesce(new.category,'')) = '' then raise exception '질환 카테고리를 골라 주세요.'; end if;
    if coalesce(new.recruit, 0) <= 0 then raise exception '모집 인원을 입력해 주세요.'; end if;
    if btrim(coalesce(new.pm,'')) = '' then raise exception '담당 PM을 입력해 주세요.'; end if;
    if btrim(coalesce(new.start_time,'')) = '' or btrim(coalesce(new.end_time,'')) = '' then raise exception '진행 시간(시작·종료)을 입력해 주세요.'; end if;
  end if;
  return new;
end $$;
drop trigger if exists applications_req_guard on public.applications;
create trigger applications_req_guard before insert or update on public.applications
  for each row execute function public.applications_req_guard();

create table if not exists public.survey_bank_groups (
  client_id  int not null references public.survey_clients(client_id) on delete cascade,
  group_id   int not null,
  name       text not null default '',
  item       text not null default '',
  updated_at timestamptz not null default now(),
  primary key (client_id, group_id)
);
alter table public.survey_bank_groups enable row level security;
grant select, insert, update, delete on public.survey_bank_groups to authenticated;
drop policy if exists sgroups_read  on public.survey_bank_groups;
drop policy if exists sgroups_admin on public.survey_bank_groups;
create policy sgroups_read on public.survey_bank_groups for select to authenticated
  using (is_admin() or client_id in (select c.client_id from survey_clients c where c.company = my_company() and c.active));
create policy sgroups_admin on public.survey_bank_groups for all to authenticated using (is_admin()) with check (is_admin());

-- 수집 프로그램이 보낸 그룹 이름 반영 (관리자가 지정한 품목은 유지)
create or replace function public.replace_survey_groups(p_client int, p_groups jsonb) returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  insert into survey_bank_groups(client_id, group_id, name, updated_at)
  select p_client, (x->>'id')::int, coalesce(x->>'name',''), now()
  from jsonb_array_elements(p_groups) x
  where coalesce(x->>'id','') ~ '^\d+$'
  on conflict (client_id, group_id) do update set name = excluded.name, updated_at = now();
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.replace_survey_groups(int, jsonb) from public, anon, authenticated;
grant execute on function public.replace_survey_groups(int, jsonb) to service_role;
