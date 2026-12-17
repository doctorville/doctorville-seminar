-- =====================================================================
-- 019 구글 시트 자동 추가: 취소 건도 추가 (2026-12-17)
--  - 진행 '취소'로 등록된 건도 시트에 추가하고 상태 칸을 '취소'로 기록
--  - 상태 칸: 취소 → '취소', 확정(ok) → '확정', 그 외 → '가예약'
--  - 등록 후 진행이 '취소'로 바뀌면 시트에서 같은 일정(일시·행사명) 줄을 찾아 상태를 '취소'로 변경
--    (못 찾으면 상태 '취소'로 새 줄 추가). 취소를 되돌리는 것은 시트에 반영하지 않음
-- 018 실행 후 실행하세요. (재실행 가능)
-- =====================================================================
create or replace function public.sheet_payload(a public.applications) returns jsonb
language sql stable set search_path = public as $$
  select jsonb_build_object(
    'date', to_char(a.event_date, 'YYYY-MM-DD'),
    'slot_key', a.slot_key,
    'fields', jsonb_build_object(
      '상태', case when coalesce(a.progress, '') = '취소' then '취소' when a.status = 'ok' then '확정' else '가예약' end,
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

create or replace function public.applications_sheet_sync() returns trigger
language plpgsql security definer set search_path = public as $$
declare oid bigint;
begin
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

-- 진행이 '취소'로 바뀔 때 → 시트 상태 '취소'
create or replace function public.applications_sheet_cancel() returns trigger
language plpgsql security definer set search_path = public as $$
declare oid bigint;
begin
  if coalesce(new.progress, '') <> '취소' or coalesce(old.progress, '') = '취소' then return null; end if;
  insert into sheet_outbox(application_id, slot_key, payload)
  values (new.id, new.slot_key, sheet_payload(new) || jsonb_build_object('action', 'cancel')) returning id into oid;
  begin
    perform sheet_send(oid);
  exception when others then
    update sheet_outbox set result = left(sqlerrm, 300) where id = oid;
  end;
  return null;
end $$;
drop trigger if exists applications_sheet_cancel on public.applications;
create trigger applications_sheet_cancel after update of progress on public.applications
  for each row execute function public.applications_sheet_cancel();
