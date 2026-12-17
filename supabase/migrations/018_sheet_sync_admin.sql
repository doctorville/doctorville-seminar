-- =====================================================================
-- 018 구글 시트 자동 추가 대상 확대 (2026-12-17)
--  - 관리자가 등록한 신청도 시트에 추가 (017은 PM 신청만)
--  - 상태 칸: 확정(ok) → '확정', 그 외 → '가예약'
--  - 진행 '취소'로 등록된 건은 추가하지 않음
--  - 주의: 일정을 DB에 일괄 등록하면 그 건수만큼 시트에도 추가됨 → 일괄 등록 전에는 sheet_sync_config.enabled=false
-- 017 실행 후 실행하세요. (재실행 가능)
-- =====================================================================
create or replace function public.sheet_payload(a public.applications) returns jsonb
language sql stable set search_path = public as $$
  select jsonb_build_object(
    'date', to_char(a.event_date, 'YYYY-MM-DD'),
    'slot_key', a.slot_key,
    'fields', jsonb_build_object(
      '상태', case when a.status = 'ok' then '확정' else '가예약' end,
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
  if coalesce(new.progress, '') = '취소' then return null; end if;   -- 관리자 등록 포함, 취소 건 제외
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

