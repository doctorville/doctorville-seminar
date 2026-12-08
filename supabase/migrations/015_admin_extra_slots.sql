-- =====================================================================
-- 015 관리자 전용 추가 일정 (2026-12-08)
--  - 관리자는 주말 일정, 한 끼니 6번째 이후(6~9번 슬롯) 일정을 등록할 수 있음
--  - 이런 일정은 관리자만 조회 (PM·외주사 화면에는 표시되지 않음)
-- 014 실행 후 실행하세요. (재실행 가능)
-- =====================================================================
alter table public.applications drop constraint if exists applications_slot_check;
alter table public.applications add constraint applications_slot_check check (slot between 1 and 9);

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
    if extract(isodow from new.event_date) > 5 and not is_admin() then raise exception '평일만 신청할 수 있습니다.'; end if;
    if new.slot > 5 and not is_admin() then raise exception '선택할 수 없는 슬롯입니다.'; end if;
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

drop policy if exists apps_read on public.applications;
create policy apps_read on public.applications for select to authenticated
  using (is_admin() or (company = my_company() and slot <= 5 and extract(isodow from event_date) <= 5));
