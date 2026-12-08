-- =====================================================================
-- 016 취소 일정은 달력에서 제외 (2026-12-08)
--  - 웨비나 진행이 '취소'가 되면 자리를 비우고(slot_key 뒤에 _c… 를 붙임) 달력에서 빠짐
--  - 취소 건은 관리자 '전체 신청 현황'에서만 조회·관리 (PM·외주사 화면에는 표시하지 않음)
--  - 관리자가 진행 상태를 '취소'에서 되돌리면 원래 자리로 복귀 (그 자리에 다른 일정이 있으면 되돌릴 수 없음)
-- 015 실행 후 실행하세요. (재실행 가능)
-- =====================================================================
create or replace function public.applications_cancel_key() returns trigger
language plpgsql security definer set search_path = public as $$
declare base text;
begin
  base := to_char(new.event_date, 'YYYY-MM-DD') || '_' || new.meal || '_' || new.slot;
  if new.progress = '취소' then
    if new.slot_key = base then new.slot_key := base || '_c' || substr(replace(new.id::text, '-', ''), 1, 8); end if;
  elsif new.slot_key <> base then
    if exists (select 1 from applications where slot_key = base and id <> new.id) then
      raise exception '원래 자리(%)에 다른 일정이 있어 취소를 되돌릴 수 없습니다.', label_slot(new.event_date, new.meal, new.slot);
    end if;
    new.slot_key := base;
  end if;
  return new;
end $$;
drop trigger if exists applications_zcancel on public.applications;
create trigger applications_zcancel before insert or update on public.applications
  for each row execute function public.applications_cancel_key();

create or replace function public.applications_lock_sync() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' and new.slot_key is distinct from old.slot_key then
    delete from slot_locks where slot_key = old.slot_key;
  end if;
  if new.progress = '취소' then
    delete from slot_locks where slot_key = new.slot_key;
  else
    insert into slot_locks(slot_key) values (new.slot_key) on conflict do nothing;
  end if;
  return null;
end $$;
drop trigger if exists applications_lock_sync on public.applications;
create trigger applications_lock_sync after insert or update on public.applications
  for each row execute function public.applications_lock_sync();

drop policy if exists apps_read on public.applications;
create policy apps_read on public.applications for select to authenticated
  using (is_admin() or (company = my_company() and slot <= 5 and extract(isodow from event_date) <= 5 and progress <> '취소'));

-- 이미 '취소'인 일정 정리 (알림·메일 없이)
begin;
alter table public.applications disable trigger applications_after;
alter table public.applications disable trigger applications_mail;
alter table public.applications disable trigger applications_lock_sync;
select set_config('app.system', '1', true);
update public.applications set progress = progress where progress = '취소' and slot_key !~ '_c[0-9a-f]+$';
delete from public.slot_locks where slot_key not in (select slot_key from public.applications where progress <> '취소');
alter table public.applications enable trigger applications_after;
alter table public.applications enable trigger applications_mail;
alter table public.applications enable trigger applications_lock_sync;
commit;
