// 사내 신청함 Worker: 결재 신청(종류별 항목은 content.ts) + 결재자 승인·반려 + 회의실 예약(겹치면 거절).
import { Hono } from "hono";
import { content, lineOf, type Field } from "../src/content";
import { type Bindings, bad, clean, csv, ownerOnly, purgeOlderThan, rateLimited, sameToken, sha256 } from "./lib";

const app = new Hono<{ Bindings: Bindings }>().basePath("/api");

app.use("*", async (c, next) => {
  await purgeOlderThan(c.env.DB, "room_booking", 30);
  await c.env.DB.prepare("DELETE FROM request WHERE status != 'pending' AND created_at < datetime('now', ?)").bind(`-${content.retentionDays} days`).run();
  await next();
  c.header("cache-control", "no-store");
  c.header("x-robots-tag", "noindex");
});

app.get("/health", c => c.json({ ok: true }));

const rand = (n: number) => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[b % 32]).join("");
const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));

function check(f: Field, v: unknown): { ok: true; value: unknown } | { ok: false; error: string } {
  const empty = v === undefined || v === null || v === "" || (Array.isArray(v) && !v.length);
  if (empty) return f.required ? { ok: false, error: `「${f.label}」을(를) 채워 주세요` } : { ok: true, value: "" };
  switch (f.type) {
    case "daterange": {
      const [a, b] = Array.isArray(v) ? v.map(String) : [];
      if (!isDate(a ?? "") || !isDate(b ?? "") || a > b) return { ok: false, error: `「${f.label}」 날짜를 확인해 주세요` };
      return { ok: true, value: [a, b] };
    }
    case "date": return isDate(String(v)) ? { ok: true, value: String(v) } : { ok: false, error: `「${f.label}」 날짜를 확인해 주세요` };
    case "number": { const n = Number(String(v).replace(/,/g, "")); return Number.isFinite(n) && n >= 0 && n < 1e12 ? { ok: true, value: n } : { ok: false, error: `「${f.label}」 숫자를 확인해 주세요` }; }
    case "choice": return f.options!.includes(String(v)) ? { ok: true, value: String(v) } : { ok: false, error: `「${f.label}」을(를) 골라 주세요` };
    default: return { ok: true, value: clean(v, f.type === "long" ? 1000 : 200) };
  }
}

app.post("/requests", async c => {
  if (await rateLimited(c, "request", 20, 3600)) return bad(c, "잠시 뒤 다시 시도해 주세요", 429);
  const b = await c.req.json().catch(() => ({}) as Record<string, unknown>);
  const kind = content.kinds.find(k => k.id === b.kind);
  const requester = clean(b.requester, 20), department = content.departments.includes(String(b.department)) ? String(b.department) : "";
  if (!kind) return bad(c, "신청 종류를 골라 주세요");
  if (!requester || !department) return bad(c, "이름과 부서를 알려 주세요");
  const raw = (b.fields && typeof b.fields === "object" ? b.fields : {}) as Record<string, unknown>;
  const fields: Record<string, unknown> = {};
  for (const f of kind.fields) {
    const r = check(f, raw[f.id]);
    if (!r.ok) return bad(c, r.error);
    fields[f.id] = r.value;
  }
  const code = rand(8);
  await c.env.DB.prepare("INSERT INTO request (code, kind, requester, department, fields) VALUES (?, ?, ?, ?, ?)").bind(code, kind.id, requester, department, JSON.stringify(fields)).run();
  return c.json({ code }, 201);
});

type Req = { id: number; code: string; kind: string; requester: string; department: string; fields: string; status: string; decided_by: string | null; comment: string | null; decided_at: string | null; created_at: string };
type Decision = { request_id: number; step: number; station: string; decision: string; decided_by: string; comment: string | null; created_at: string };
/** 신청 행에 결재선 기록(decision)을 붙인다. where 는 request 를 고르는 SQL 조각과 그 바인딩 — 두 표를 같은 조건으로 읽는다. */
async function withDecisions(db: D1Database, where: string, binds: unknown[], order: string) {
  const [reqs, decs] = await db.batch([
    db.prepare(`SELECT * FROM request WHERE ${where} ${order}`).bind(...binds),
    db.prepare(`SELECT request_id, step, station, decision, decided_by, comment, created_at FROM decision WHERE request_id IN (SELECT id FROM request WHERE ${where} ${order}) ORDER BY step`).bind(...binds),
  ]);
  const byReq = new Map<number, Decision[]>();
  for (const d of decs.results as Decision[]) byReq.set(d.request_id, [...(byReq.get(d.request_id) ?? []), d]);
  return (reqs.results as Req[]).map(r => ({ ...r, fields: JSON.parse(r.fields), decisions: byReq.get(r.id) ?? [] }));
}

app.get("/requests", async c => {
  const codes = (c.req.query("codes") ?? "").split(",").map(s => s.trim().toUpperCase()).filter(s => /^[A-Z0-9]{8}$/.test(s)).slice(0, 50);
  if (!codes.length) return c.json({ rows: [] });
  return c.json({ rows: await withDecisions(c.env.DB, `code IN (${codes.map(() => "?").join(",")})`, codes, "ORDER BY id DESC") });
});

app.post("/requests/:code/withdraw", async c => {
  const r = await c.env.DB.prepare("UPDATE request SET status = 'withdrawn' WHERE code = ? AND status = 'pending'").bind(c.req.param("code").toUpperCase()).run();
  return r.meta.changes ? c.json({ ok: true }) : bad(c, "대기 중인 신청만 회수할 수 있어요", 409);
});

// ── 회의실 ──
const [openH, closeH] = content.roomHours;
app.get("/rooms", async c => {
  const date = c.req.query("date") ?? "";
  if (!isDate(date)) return bad(c, "날짜를 확인해 주세요");
  const { results } = await c.env.DB.prepare("SELECT id, room, start_min, end_min, title, booker FROM room_booking WHERE date = ? ORDER BY start_min").bind(date).all();
  return c.json({ rows: results });
});

app.post("/rooms/book", async c => {
  if (await rateLimited(c, "room", 30, 3600)) return bad(c, "잠시 뒤 다시 시도해 주세요", 429);
  const b = await c.req.json().catch(() => ({}) as Record<string, unknown>);
  const room = content.rooms.find(r => r.id === b.room)?.id, date = String(b.date ?? ""), start = Number(b.start), end = Number(b.end);
  const title = clean(b.title, 40), booker = clean(b.booker, 20);
  if (!room || !isDate(date)) return bad(c, "회의실과 날짜를 골라 주세요");
  if (!Number.isInteger(start) || !Number.isInteger(end) || start % content.roomSlotMinutes || end % content.roomSlotMinutes || start < openH * 60 || end > closeH * 60 || end <= start) return bad(c, "시간을 확인해 주세요");
  if (!title || !booker) return bad(c, "회의 이름과 예약자를 적어 주세요");
  const now = new Date(Date.now() + 9 * 3600e3), today = now.toISOString().slice(0, 10);
  if (date < today || (date === today && start < now.getUTCHours() * 60 + now.getUTCMinutes())) return bad(c, "지난 시간은 예약할 수 없어요");
  const key = rand(16);
  // 겹치는 예약이 없을 때만 넣는다 (한 문장이라 동시에 눌러도 하나만 들어간다)
  const r = await c.env.DB.prepare("INSERT INTO room_booking (room, date, start_min, end_min, title, booker, cancel_key_hash) SELECT ?, ?, ?, ?, ?, ?, ? WHERE NOT EXISTS (SELECT 1 FROM room_booking WHERE room = ? AND date = ? AND start_min < ? AND ? < end_min)")
    .bind(room, date, start, end, title, booker, await sha256(key), room, date, end, start).run();
  if (!r.meta.changes) return bad(c, "그 시간에 이미 예약이 있어요", 409);
  return c.json({ id: r.meta.last_row_id, cancelKey: key }, 201);
});

app.delete("/rooms/:id{[0-9]+}", async c => {
  const row = await c.env.DB.prepare("SELECT cancel_key_hash FROM room_booking WHERE id = ?").bind(Number(c.req.param("id"))).first<{ cancel_key_hash: string }>();
  if (!row) return bad(c, "없는 예약이에요", 404);
  if (!sameToken(await sha256(c.req.header("x-cancel-key") ?? ""), row.cancel_key_hash)) return bad(c, "예약한 사람만 취소할 수 있어요", 403);
  await c.env.DB.prepare("DELETE FROM room_booking WHERE id = ?").bind(Number(c.req.param("id"))).run();
  return c.json({ ok: true });
});

// ── 결재자 ──
app.get("/admin/requests", ownerOnly, async c => {
  return c.json({ rows: await withDecisions(c.env.DB, "1 = 1", [], "ORDER BY status = 'pending' DESC, id DESC LIMIT 500") });
});
// 결재선의 다음 칸에 도장을 찍는다. 반려는 어느 칸에서든 신청을 끝내고, 승인은 마지막 칸에서만 신청을 끝낸다.
app.post("/admin/requests/:id{[0-9]+}", ownerOnly, async c => {
  const b = await c.req.json().catch(() => ({}) as Record<string, unknown>);
  const decision = String(b.decision), comment = clean(b.comment, 300);
  if (!["approved", "rejected"].includes(decision)) return bad(c, "승인 또는 반려를 골라 주세요");
  if (decision === "rejected" && !comment) return bad(c, "반려 사유를 적어 주세요");
  const id = Number(c.req.param("id"));
  const r = await c.env.DB.prepare("SELECT kind, status FROM request WHERE id = ?").bind(id).first<{ kind: string; status: string }>();
  if (!r || r.status !== "pending") return bad(c, "이미 처리됐거나 회수된 신청이에요", 409);
  const line = lineOf(r.kind);
  const done = (await c.env.DB.prepare("SELECT COUNT(*) AS n FROM decision WHERE request_id = ? AND decision = 'approved'").bind(id).first<{ n: number }>())?.n ?? 0;
  const step = Math.min(done, line.length - 1), station = line[step];
  // 화면이 보고 있던 칸(step)을 함께 보내면 그 칸이 아직 차례일 때만 찍는다 — 그 사이 다른 결재자가 찍었으면 409
  if (b.step !== undefined && Number(b.step) !== step) return bad(c, "다른 결재자가 방금 이 칸을 처리했어요. 새로고침해 주세요", 409);
  const by = clean(b.by, 20) || station;
  // (request_id, step) 가 UNIQUE 라 두 결재자가 같은 칸을 동시에 찍어도 하나만 들어간다
  const ins = await c.env.DB.prepare("INSERT OR IGNORE INTO decision (request_id, step, station, decision, decided_by, comment) VALUES (?, ?, ?, ?, ?, ?)").bind(id, step, station, decision, by, comment || null).run();
  if (!ins.meta.changes) return bad(c, "다른 결재자가 방금 이 칸을 처리했어요", 409);
  const final = decision === "rejected" || step + 1 >= line.length;
  if (final) await c.env.DB.prepare("UPDATE request SET status = ?, comment = ?, decided_by = ?, decided_at = datetime('now') WHERE id = ? AND status = 'pending'").bind(decision, comment || null, by, id).run();
  return c.json({ ok: true, step, station, status: final ? decision : "pending", next: final ? null : line[step + 1] });
});
app.delete("/admin/rooms/:id{[0-9]+}", ownerOnly, async c => {
  await c.env.DB.prepare("DELETE FROM room_booking WHERE id = ?").bind(Number(c.req.param("id"))).run();
  return c.json({ ok: true });
});
app.get("/admin/requests.csv", ownerOnly, async c => {
  const { results } = await c.env.DB.prepare("SELECT * FROM request ORDER BY id DESC").all<Req>();
  const status: Record<string, string> = { pending: "대기", approved: "승인", rejected: "반려", withdrawn: "회수" };
  const kindName = (id: string) => content.kinds.find(k => k.id === id)?.name ?? id;
  const { results: decs } = await c.env.DB.prepare("SELECT request_id, station, decision, decided_by FROM decision ORDER BY step").all<Decision>();
  const trail = (id: number) => decs.filter(d => d.request_id === id).map(d => `${d.station} ${status[d.decision]}(${d.decided_by})`).join(" → ");
  return csv(c, "신청.csv", ["번호", "종류", "신청자", "부서", "내용", "상태", "결재선", "결재자", "의견", "신청 시각(UTC)"],
    results.map(r => [r.code, kindName(r.kind), r.requester, r.department, Object.values(JSON.parse(r.fields)).map(v => (Array.isArray(v) ? v.join("~") : v)).join(" / "), status[r.status], trail(r.id), r.decided_by ?? "", r.comment ?? "", r.created_at]));
});

app.notFound(c => c.json({ error: "not found" }, 404));
app.onError((err, c) => { console.error(err); return c.json({ error: "잠시 뒤 다시 시도해 주세요" }, 500); });

export default app;
