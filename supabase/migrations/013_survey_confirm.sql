-- =====================================================================
-- 013 심화설문 문항 확정 (2026-12-04)
--  - 관리자가 신청 건의 심화설문 문항(문항은행 선택·직접 입력)을 확인하고 '확정'
--  - PM이 설문 유형·문항을 바꾸면 확정이 자동으로 풀림
-- 012 실행 후 실행하세요. (재실행 가능)
-- =====================================================================
alter table public.applications add column if not exists survey_q_confirmed    boolean not null default false;
alter table public.applications add column if not exists survey_q_confirmed_at timestamptz;
alter table public.applications add column if not exists survey_q_confirmed_by text not null default '';

create or replace function public.applications_sq_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if current_setting('app.system', true) = '1' then return new; end if;
  if tg_op = 'INSERT' then
    if not is_admin() then new.survey_q_confirmed := false; new.survey_q_confirmed_at := null; new.survey_q_confirmed_by := ''; end if;
  elsif not is_admin() then
    if (new.survey_on, new.survey, new.survey_questions) is distinct from (old.survey_on, old.survey, old.survey_questions) then
      new.survey_q_confirmed := false; new.survey_q_confirmed_at := null; new.survey_q_confirmed_by := '';
    else
      new.survey_q_confirmed := old.survey_q_confirmed; new.survey_q_confirmed_at := old.survey_q_confirmed_at; new.survey_q_confirmed_by := old.survey_q_confirmed_by;
    end if;
    return new;
  end if;
  -- 관리자: 확정 상태가 바뀌면 시각·확정자 기록
  if new.survey_q_confirmed and (tg_op = 'INSERT' or not old.survey_q_confirmed) then
    new.survey_q_confirmed_at := now();
    select coalesce(nullif(name,''), login_id) into new.survey_q_confirmed_by from profiles where id = auth.uid();
    new.survey_q_confirmed_by := coalesce(new.survey_q_confirmed_by, '');
  elsif not new.survey_q_confirmed then
    new.survey_q_confirmed_at := null; new.survey_q_confirmed_by := '';
  end if;
  return new;
end $$;
drop trigger if exists applications_sq_guard on public.applications;
create trigger applications_sq_guard before insert or update on public.applications
  for each row execute function public.applications_sq_guard();
