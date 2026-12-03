// Edge Function: send-mail — mail_outbox 대기 메일을 Resend 로 발송
// 비밀값(Supabase → Edge Functions → Secrets): RESEND_API_KEY, MAIL_FROM (예: "닥터빌 세미나 <noreply@mcircle.biz>")
// SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY 는 Supabase 가 자동으로 넣어 줍니다.
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

Deno.serve(async () => {
  const key = Deno.env.get("RESEND_API_KEY");
  const from = Deno.env.get("MAIL_FROM") ?? "닥터빌 세미나 <onboarding@resend.dev>";
  if (!key) return new Response(JSON.stringify({ error: "RESEND_API_KEY 미설정" }), { status: 500 });
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: rows, error } = await db.from("mail_outbox").select("*")
    .is("sent_at", null).lt("tries", 5).order("created_at").limit(20);
  if (error) return new Response(JSON.stringify({ error: error.message }), { status: 500 });
  let sent = 0, failed = 0;
  for (const m of rows ?? []) {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: [m.to_email], subject: m.subject, html: m.html }),
    });
    if (r.ok) {
      sent++;
      await db.from("mail_outbox").update({ sent_at: new Date().toISOString(), error: "" }).eq("id", m.id);
    } else {
      failed++;
      const t = (await r.text()).slice(0, 500);
      await db.from("mail_outbox").update({ tries: m.tries + 1, error: `${r.status} ${t}` }).eq("id", m.id);
    }
  }
  return new Response(JSON.stringify({ sent, failed }), { headers: { "Content-Type": "application/json" } });
});
