// Edge Function: sync-survey-bank — 심화설문 문항은행 수신 (사내 PC 수집 프로그램이 매일 XML 을 보내 줌)
// 설문 관리자(survey-admin.villeway.com)는 해외 서버 접속을 막고 있어, 접속이 허용된 사내 PC 에서 XML 을 받아 여기로 보냄
// 비밀값(Supabase → Edge Functions → Secrets): SURVEY_PUSH_KEY — 사내 PC 설치 시 만들어지는 수신 키
// 요청(POST, 헤더 x-sync-key):
//   {"action":"clients"}                          → 수집할 클라이언트 목록
//   {"client_id":1,"pages":["<?xml ...>", ...]}    → 해당 클라이언트 문항 통째 교체
//   {"action":"groups","client_id":1,"groups":[{"id":31,"name":"..."}]} → 문항 그룹 이름
//   {"action":"log","message":"..."}              → 수집 프로그램 오류 기록
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { "Content-Type": "application/json" } });

function decode(s: string): string {
  return s.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&(lt|gt|quot|apos|nbsp|middot|amp);/g, (_, e) => ({ lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", middot: "·", amp: "&" } as Record<string, string>)[e]);
}
const tag = (b: string, t: string) => { const m = new RegExp(`<${t}>([\\s\\S]*?)</${t}>`).exec(b); return m ? decode(m[1]) : ""; };
const plain = (html: string) => decode(html.replace(/<br\s*\/?>/gi, "\n").replace(/<\/p>/gi, "\n").replace(/<[^>]+>/g, "")).replace(/\n{2,}/g, "\n").trim();

function parse(xml: string) {
  if (!/<questionBankItems[^>]*>/.test(xml)) throw new Error("XML 형식이 아닙니다 (설문 관리자 로그인 화면이 왔을 수 있음)");
  return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map((m) => ({
    id: Number(tag(m[1], "id")), groupId: tag(m[1], "groupId"), subject: tag(m[1], "subject").trim(),
    type: tag(m[1], "type"), description: plain(tag(m[1], "description")), active: tag(m[1], "active") !== "false",
  })).filter((x) => x.id && x.subject);
}

Deno.serve(async (req) => {
  const key = Deno.env.get("SURVEY_PUSH_KEY");
  if (!key) return json({ error: "SURVEY_PUSH_KEY 미설정" }, 500);
  if (req.method !== "POST" || req.headers.get("x-sync-key") !== key) return json({ error: "인증 실패" }, 401);
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const log = (client_id: number | null, ok: boolean, message: string, items = 0) =>
    db.from("survey_sync_log").insert({ client_id, ok, items, message: String(message).slice(0, 500) });

  let body: any = {};
  try { body = await req.json(); } catch { return json({ error: "요청 형식 오류" }, 400); }

  if (body.action === "clients") {
    const { data } = await db.from("survey_clients").select("client_id,company").eq("active", true).order("client_id");
    return json({ clients: data ?? [] });
  }
  if (body.action === "groups") {
    const gid = Number(body.client_id);
    const groups = Array.isArray(body.groups) ? body.groups.filter((g: any) => g && /^\d+$/.test(String(g.id))).map((g: any) => ({ id: Number(g.id), name: String(g.name ?? "").slice(0, 200) })) : [];
    if (!gid || !groups.length) return json({ ok: false, groups: 0 });
    const { data: n, error } = await db.rpc("replace_survey_groups", { p_client: gid, p_groups: groups });
    if (error) { await log(gid, false, "그룹 이름 저장 실패: " + error.message); return json({ error: error.message }, 500); }
    return json({ ok: true, groups: n });
  }
  if (body.action === "log") { await log(body.client_id ?? null, false, "[사내 PC] " + (body.message ?? "")); return json({ ok: true }); }

  const cid = Number(body.client_id);
  if (!cid || !Array.isArray(body.pages)) return json({ error: "client_id, pages 필요" }, 400);
  try {
    const items = body.pages.flatMap((p: string) => parse(String(p)));
    if (!items.length) { await log(cid, false, "받은 문항이 0건이라 기존 문항을 유지했습니다"); return json({ ok: false, items: 0 }); }
    const { data: n, error } = await db.rpc("replace_survey_bank", { p_client: cid, p_items: items });
    if (error) throw new Error(error.message);
    return json({ ok: true, items: n });
  } catch (e) {
    await log(cid, false, (e as Error).message);
    return json({ error: (e as Error).message }, 500);
  }
});
