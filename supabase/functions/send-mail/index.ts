// Edge Function: send-mail — mail_outbox 대기 메일 발송 (pg_cron 이 1분마다 호출)
// 기본: Gmail SMTP(465) — 비밀값(Supabase → Edge Functions → Secrets)
//   GMAIL_USER          발신 Gmail 주소 (기본 doctorville123@gmail.com)
//   GMAIL_APP_PASSWORD  Google 계정 '앱 비밀번호' 16자리 (2단계 인증 필요)
//   MAIL_FROM_NAME      보내는 사람 이름 (기본 "닥터빌 세미나")
// 선택: GMAIL_APP_PASSWORD 가 없고 RESEND_API_KEY 가 있으면 Resend 로 발송 (MAIL_FROM 사용)
// SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY 는 Supabase 가 자동으로 넣어 줍니다.
import { createClient } from "npm:@supabase/supabase-js@2.45.4";
import nodemailer from "npm:nodemailer@6.9.16";

type Mail = { id: number; to_email: string; subject: string; html: string; tries: number };

Deno.serve(async () => {
  const gmailUser = Deno.env.get("GMAIL_USER") ?? "doctorville123@gmail.com";
  const gmailPass = (Deno.env.get("GMAIL_APP_PASSWORD") ?? "").replace(/\s+/g, "");
  const fromName = Deno.env.get("MAIL_FROM_NAME") ?? "닥터빌 세미나";
  const resendKey = Deno.env.get("RESEND_API_KEY");
  if (!gmailPass && !resendKey) {
    return new Response(JSON.stringify({ error: "발송 설정 없음: GMAIL_APP_PASSWORD 미설정" }), { status: 500 });
  }

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: rows, error } = await db.from("mail_outbox").select("id,to_email,subject,html,tries")
    .is("sent_at", null).lt("tries", 5).order("created_at").limit(20);
  if (error) return new Response(JSON.stringify({ error: error.message }), { status: 500 });
  if (!rows?.length) return new Response(JSON.stringify({ sent: 0, failed: 0 }), { headers: { "Content-Type": "application/json" } });

  let send: (m: Mail) => Promise<void>;
  let close = () => {};
  if (gmailPass) {
    const tr = nodemailer.createTransport({
      host: "smtp.gmail.com", port: 465, secure: true, pool: true, maxConnections: 1,
      auth: { user: gmailUser, pass: gmailPass },
    });
    send = async (m) => {
      await tr.sendMail({ from: { name: fromName, address: gmailUser }, to: m.to_email, subject: m.subject, html: m.html });
    };
    close = () => tr.close();
  } else {
    const from = Deno.env.get("MAIL_FROM") ?? `${fromName} <onboarding@resend.dev>`;
    send = async (m) => {
      const r = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${resendKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({ from, to: [m.to_email], subject: m.subject, html: m.html }),
      });
      if (!r.ok) throw new Error(`${r.status} ${(await r.text()).slice(0, 400)}`);
    };
  }

  let sent = 0, failed = 0;
  for (const m of rows as Mail[]) {
    try {
      await send(m);
      sent++;
      await db.from("mail_outbox").update({ sent_at: new Date().toISOString(), error: "" }).eq("id", m.id);
    } catch (e) {
      failed++;
      const msg = String((e as Error)?.message ?? e).slice(0, 500);
      // 로그인 실패(앱 비밀번호 오류 등)는 메일 문제가 아니므로 시도 횟수를 늘리지 않고 중단
      if (/535|534|Invalid login|Username and Password|EAUTH/i.test(msg)) {
        await db.from("mail_outbox").update({ error: "[발송 계정 로그인 실패] " + msg }).eq("id", m.id);
        break;
      }
      await db.from("mail_outbox").update({ tries: m.tries + 1, error: msg }).eq("id", m.id);
    }
  }
  close();
  return new Response(JSON.stringify({ sent, failed }), { headers: { "Content-Type": "application/json" } });
});
