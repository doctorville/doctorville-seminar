-- =====================================================================
-- 010 메일 발송 스케줄 (009 실행 + Edge Function 'send-mail' 배포 후 실행)
--  - 1분마다 send-mail 호출 → mail_outbox 대기 메일을 Resend 로 발송
--  - 매일 09:00(KST) 행사 14일 이내 미기입 건 리마인드 메일 적재
--  - 호출에 쓰는 키는 공개(anon) 키입니다. 실제 발송 권한은 Edge Function 비밀값(RESEND_API_KEY)에만 있습니다.
-- =====================================================================
create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.unschedule(jobid) from cron.job where jobname in ('dv-send-mail','dv-remind');

select cron.schedule('dv-send-mail', '* * * * *', $job$
  select net.http_post(
    url := 'https://lzwbqgexdgtsoihsifke.supabase.co/functions/v1/send-mail',
    headers := jsonb_build_object('Content-Type','application/json',
      'Authorization','Bearer ' || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imx6d2JxZ2V4ZGd0c29paHNpZmtlIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTMwODAwOTgsImV4cCI6MjEwODY1NjA5OH0.kQb3Z28ZvAXysWdqlX4Y8qX01QFgH3oXpIi5nsrmgx4'),
    body := '{}'::jsonb)
  where exists (select 1 from public.mail_outbox where sent_at is null and tries < 5);
$job$);

select cron.schedule('dv-remind', '0 0 * * *', $job$ select public.enqueue_reminders(); $job$);
