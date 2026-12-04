// Edge Function: sync-survey-bank — 빌웨이 설문 관리자 문항은행 XML → survey_bank_items (클라이언트별 통째 교체)
// pg_cron 이 매일 08:00(KST) 호출, 관리자 사이트 '지금 갱신' 버튼으로도 호출
// 비밀값(Supabase → Edge Functions → Secrets):
//   SURVEY_ADMIN_ID / SURVEY_ADMIN_PW  설문 관리자 전용(시스템용) 계정
//   SURVEY_ADMIN_URL (선택, 기본 https://survey-admin.villeway.com)
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const BASE = (Deno.env.get("SURVEY_ADMIN_URL") ?? "https://survey-admin.villeway.com").replace(/\/+$/, "") + "/data/v1";
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { "Content-Type": "application/json" } });

function decode(s: string): string {
  return s.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&(lt|gt|quot|apos|nbsp|middot|amp);/g, (_, e) => ({ lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", middot: "·", amp: "&" } as Record<string, string>)[e]);
}
const tag = (b: string, t: string) => { const m = new RegExp(`<${t}>([\\s\\S]*?)</${t}>`).exec(b); return m ? decode(m[1]) : ""; };
const plain = (html: string) => decode(html.replace(/<br\s*\/?>/gi, "\n").replace(/<\/p>/gi, "\n").replace(/<[^>]+>/g, "")).replace(/\n{2,}/g, "\n").trim();

function parse(xml: string) {
  const root = /<questionBankItems([^>]*)>/.exec(xml);
  if (!root) throw new Error("XML 형식이 아닙니다 (로그인 화면이 왔거나 주소가 바뀌었을 수 있음)");
  const attr = (k: string) => Number((new RegExp(`${k}="(\\d+)"`).exec(root[1]) ?? [])[1] ?? 0);
  const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map((m) => ({
    id: Number(tag(m[1], "id")), groupId: tag(m[1], "groupId"), subject: tag(m[1], "subject").trim(),
    type: tag(m[1], "type"), description: plain(tag(m[1], "description")), active: tag(m[1], "active") !== "false",
  })).filter((x) => x.id && x.subject);
  return { items, totalPages: attr("totalPages"), total: attr("totalElements") };
}

async function signIn(id: string, pw: string): Promise<string> {
  const r = await fetch(`${BASE}/auth/sign-in`, {
    method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ username: id, password: pw, adminId: id, adminPw: pw }),
  });
  const t = await r.text();
  if (!r.ok) throw new Error(`설문 관리자 로그인 실패 (${r.status})`);
  let j: any = {}; try { j = JSON.parse(t); } catch { /* ignore */ }
  const d = j?.data ?? j;
  if (d?.accessToken) return String(d.accessToken);
  if (d?.secureToken) {
    const c = await fetch(`${BASE}/auth/convert-secure-token`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ secureToken: d.secureToken }),
    });
    const cj: any = await c.json().catch(() => ({}));
    const tok = cj?.data?.accessToken ?? cj?.accessToken;
    if (tok) return String(tok);
  }
  throw new Error("설문 관리자 로그인 응답에서 인증 정보를 찾지 못했습니다");
}

async function fetchAll(token: string, clientId: number) {
  const all: ReturnType<typeof parse>["items"] = [];
  for (let page = 0; page < 50; page++) {
    const r = await fetch(`${BASE}/question-bank-item/xml?clientId=${clientId}&status=active&size=100&page=${page}`, {
      headers: { Authorization: token, Accept: "application/xml" },
    });
    if (!r.ok) throw new Error(`문항은행 XML 조회 실패 (clientId ${clientId}, ${r.status})`);
    const p = parse(await r.text());
    all.push(...p.items);
    if (page + 1 >= (p.totalPages || 1) || p.items.length === 0) break;
  }
  return all;
}

Deno.serve(async () => {
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const log = (client_id: number | null, ok: boolean, message: string, items = 0) =>
    db.from("survey_sync_log").insert({ client_id, ok, items, message: message.slice(0, 500) });

  // 짧은 시간 중복 호출 방지(2분)
  const { data: last } = await db.from("survey_sync_log").select("created_at").order("id", { ascending: false }).limit(1);
  if (last?.[0] && Date.now() - new Date(last[0].created_at).getTime() < 120000) return json({ skipped: "최근 2분 안에 갱신함" });

  const id = Deno.env.get("SURVEY_ADMIN_ID"), pw = Deno.env.get("SURVEY_ADMIN_PW");
  if (!id || !pw) { await log(null, false, "SURVEY_ADMIN_ID / SURVEY_ADMIN_PW 미설정"); return json({ error: "계정 미설정" }, 500); }

  const { data: clients } = await db.from("survey_clients").select("client_id,company").eq("active", true).order("client_id");
  let token: string;
  try { token = await signIn(id, pw); } catch (e) { await log(null, false, String((e as Error).message)); return json({ error: String(e) }, 500); }

  const result: Record<string, unknown> = {};
  for (const c of clients ?? []) {
    try {
      const items = await fetchAll(token, c.client_id);
      // 0건이면 기존 문항을 지우지 않음 (일시 오류 대비)
      if (!items.length) { await log(c.client_id, false, "가져온 문항이 0건이라 기존 문항을 유지했습니다"); result[c.company] = 0; continue; }
      const { data: n, error } = await db.rpc("replace_survey_bank", { p_client: c.client_id, p_items: items });
      if (error) throw new Error(error.message);
      result[c.company] = n;
    } catch (e) {
      await log(c.client_id, false, String((e as Error).message));
      result[c.company] = "실패";
    }
  }
  return json({ ok: true, result });
});
