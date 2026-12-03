-- =====================================================================
-- 011 요청서(그림) 기준 보완 (2026-12-03)
--  - 메일 제목·본문을 요청 예시에 맞춤: [닥터빌 세미나] ...
--  - 조정·취소 메일에 사유(조정 메모) 포함, 본문에 담당PM·품목 표시
--  - 심화설문 문항은 데이터 연동 방식 확정 전까지 리마인드 대상에서 제외
--  - 닥터빌 플랫폼 아이콘 글자 'DV' → '닥터빌'
-- 010 실행 후 실행하세요. (재실행 가능)
-- =====================================================================
update public.platforms set short = '닥터빌' where is_doctorville and short = 'DV';

create or replace function public.mail_day(a applications) returns text
language sql immutable as $$
  select to_char(a.event_date, 'FMMM/FMDD') || '(' || (array['월','화','수','목','금','토','일'])[extract(isodow from a.event_date)::int] || ') '
      || coalesce(nullif(a.start_time, ''), case when a.meal = 'L' then '점심' else '저녁' end) || ' ' || a.type;
$$;

create or replace function public.app_mail_rows(a applications) returns text
language sql stable as $$
  select mail_rows(array[
    array['일정', mail_day(a) || case when a.end_time <> '' then ' (~' || a.end_time || ')' else '' end],
    array['슬롯', label_slot(a.event_date, a.meal, a.slot)],
    array['회사', a.company],
    array['담당PM', coalesce(nullif(a.pm, ''), a.applicant)],
    array['품목', coalesce(nullif(a.lead_item, ''), nullif(a.item, ''), '-')],
    array['행사명', a.title], array['연제', a.topic]]);
$$;

create or replace function public.applications_mail() returns trigger
language plpgsql security definer set search_path = public as $$
declare owner_mail text; owner_role text; head text; reason text;
begin
  if tg_op = 'INSERT' then
    if not new.admin_registered then
      insert into mail_outbox(to_email, subject, html, kind, slot_key)
      select p.email, '[닥터빌 세미나] 신규 신청이 접수되었습니다 · ' || mail_day(new),
             mail_html('신규 신청이 접수되었습니다', app_mail_rows(new)
               || '<p style="font-size:14px;margin-top:14px">관리자 사이트에서 확인 후 승인 부탁드립니다.</p>'
               || '<p style="font-size:13px"><a href="https://doctorville.github.io/doctorville-seminar/admin/" style="color:#1d4ed8">관리자 사이트 열기</a></p>'),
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
      values (owner_mail, '[닥터빌 세미나] 신청하신 일정이 취소되었습니다 · ' || mail_day(old),
              mail_html('신청하신 일정이 취소되었습니다',
                mail_rows(array[array['상태','취소'], array['사유', coalesce(nullif(old.adjust_note,''), '닥터빌 운영팀에 문의해 주세요.')]]) || app_mail_rows(old)),
              'cancel', old.slot_key);
    end if;
    return null;
  end if;

  reason := coalesce(nullif(new.adjust_note, ''), '-');
  if new.status is distinct from old.status and new.status in ('ok','adj') then
    head := case new.status when 'ok' then '신청하신 일정이 확정되었습니다' else '신청하신 일정에 조정이 필요합니다' end;
    insert into mail_outbox(to_email, subject, html, kind, slot_key)
    values (owner_mail, '[닥터빌 세미나] ' || head || ' · ' || mail_day(new),
            mail_html(head,
              mail_rows(case when new.status = 'ok' then array[array['상태','확정']]
                             else array[array['상태','조정'], array['사유', reason]] end)
              || app_mail_rows(new)
              || '<p style="font-size:13px;color:#6b7280;margin-top:12px">조정, 취소 시에는 사유가 함께 안내됩니다.</p>'),
            new.status, new.slot_key);
  end if;
  if new.progress is distinct from old.progress and new.progress = '취소' then
    insert into mail_outbox(to_email, subject, html, kind, slot_key)
    values (owner_mail, '[닥터빌 세미나] 신청하신 일정이 취소되었습니다 · ' || mail_day(new),
            mail_html('신청하신 일정이 취소되었습니다',
              mail_rows(array[array['상태','취소'], array['사유', reason]]) || app_mail_rows(new)),
            'cancel', new.slot_key);
  end if;
  return null;
end $$;

-- 리마인드: 제목·본문 요청 예시 반영, 심화설문 문항 제외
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
  if a.type = '웹심포지움' and (is_blank(a.rental_start) or is_blank(a.rental_end)) then m := array_append(m, '대관 시간'::text); end if;
  if is_blank(a.pm) then m := array_append(m, '담당PM'::text); end if;
  for s in select * from jsonb_array_elements(a.speakers) loop
    if s->>'role' = 'chair' or coalesce((s->>'chair')::boolean, false) then has_chair := true; end if;
    if coalesce(s->>'role','') <> 'chair' then n := n + 1; end if;
    if is_blank(s->>'spk') or is_blank(s->>'aff') then
      m := array_append(m, (case when s->>'role' = 'chair' then '좌장' else '연자' end)::text);
    elsif a.type = '웹심포지움' and coalesce(s->>'role','') <> 'chair' and is_blank(s->>'topic') then
      m := array_append(m, '연자별 주제'::text);
    end if;
  end loop;
  if n = 0 then m := array_append(m, '연자'::text); end if;
  if a.type = '웹심포지움' and not has_chair then m := array_append(m, '좌장'::text); end if;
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
      values (em, '[닥터빌 세미나] 행사 정보 작성 부탁드립니다 · ' || mail_day(a),
              mail_html('행사 정보 작성 부탁드립니다',
                mail_rows(array[array['미기입 항목', array_to_string(miss, ', ')]])
                || app_mail_rows(a)
                || '<p style="font-size:14px;margin-top:12px">빈칸이거나 ‘미정’으로 적힌 항목입니다. 신청 사이트에서 작성해 주세요.</p>'
                || '<p style="font-size:13px;color:#6b7280">행사 14일 전 기준으로 자동 발송됩니다.</p>'), 'remind', a.slot_key);
      cnt := cnt + 1;
    end if;
    update applications set reminded_at = now() where id = a.id;
  end loop;
  return cnt;
end $$;
revoke all on function public.enqueue_reminders() from public, anon, authenticated;
