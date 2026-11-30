// 과학실 예약 Worker: 학생 신청 → 담당 선생님 수락/거절(+메시지) → 학생이 내 신청에서 확인.
import { Hono } from "hono";
import { OTHER, addDays, rooms, shortDate, slotsFor, todayKST, windowDays } from "../src/content";
import { notify, publicKey } from "./push";
import { type Bindings, bad, clean, ownerOnly, rateLimited } from "./lib";

const app = new Hono<{ Bindings: Bindings }>().basePath("/api");

app.use("*", async (c, next) => {
  await next();
  c.header("cache-control", "no-store");
  c.header("x-robots-tag", "noindex");
});

const rand = (n: number) => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[b % 32]).join("");

type Row = { id: number; code: string; team: string; student: string; teacher: string; room: string; date: string; slots: string; status: string; is_public: number; student_id: number | null; reply: string | null; decided_at: string | null; decided_by: string | null; seen_at: string | null; created_at: string };
const DEFAULT_MAX: number | null = null; // 정해 두지 않으면 제한 없음
// 같은 호실·날짜의 시간별 수용 팀 수와 이미 수락된 팀 수를 비교해 꽉 찬 시간을 돌려준다.
async function fullSlots(db: D1Database, date: string, room: string, slots: string[], exceptId = -1) {
  const [lim, acc] = await Promise.all([
    db.prepare("SELECT slot, max FROM capacity WHERE date = ? AND room = ?").bind(date, room).all<{ slot: string; max: number }>(),
    db.prepare("SELECT slots FROM booking WHERE status = 'approved' AND date = ? AND room = ? AND id != ?").bind(date, room, exceptId).all<{ slots: string }>(),
  ]);
  const max = new Map(lim.results.map(r => [r.slot, r.max]));
  const used = new Map<string, number>();
  for (const r of acc.results) for (const x of JSON.parse(r.slots) as string[]) used.set(x, (used.get(x) ?? 0) + 1);
  return slots.filter(s => max.has(s) && (used.get(s) ?? 0) >= max.get(s)!);
}
const out = (r: Row) => ({ ...r, slots: JSON.parse(r.slots) as string[] });

type Ctx = Parameters<typeof rateLimited>[0];
const me = async (c: Ctx) => {
  const t = c.req.header("x-student-token") ?? "";
  return t ? c.env.DB.prepare("SELECT s.id, s.sid, s.name FROM student_session x JOIN student s ON s.id = x.student_id WHERE x.token = ?").bind(t).first<{ id: number; sid: string; name: string }>() : null;
};

// 학생 계정: 학번 4자리 + 이름. 처음이면 계정이 만들어지고, 있으면 그대로 로그인한다.
app.post("/student/login", async c => {
  if (await rateLimited(c, "login", 40, 600)) return bad(c, "잠시 뒤 다시 시도해 주세요", 429);
  const b = await c.req.json().catch(() => ({})) as Record<string, any>;
  const sid = clean(b.sid, 4), name = clean(b.name, 12).replace(/\s+/g, "");
  if (!/^\d{4}$/.test(sid)) return bad(c, "학번 4자리를 숫자로 적어 주세요. 예: 2217");
  if (!name) return bad(c, "이름을 적어 주세요");
  const token = crypto.randomUUID() + crypto.randomUUID();
  await c.env.DB.batch([
    c.env.DB.prepare("INSERT OR IGNORE INTO student (sid, name, pin_hash) VALUES (?,?,'')").bind(sid, name),
    c.env.DB.prepare("INSERT INTO student_session (token, student_id) SELECT ?, id FROM student WHERE sid = ? AND name = ?").bind(token, sid, name),
  ]);
  return c.json({ token, sid, name });
});

app.get("/student/me", async c => { const u = await me(c); return u ? c.json(u) : bad(c, "로그인이 필요해요", 403); });

app.get("/push/key", async c => c.json({ key: await publicKey(c.env.DB) }));

app.post("/push/subscribe", async c => {
  if (await rateLimited(c, "push", 30, 3600)) return bad(c, "잠시 뒤 다시 시도해 주세요", 429);
  const b = await c.req.json().catch(() => ({})) as Record<string, any>;
  const endpoint = clean(b.endpoint, 600), p256dh = clean(b.keys?.p256dh, 200), auth = clean(b.keys?.auth, 100);
  if (!endpoint.startsWith("https://") || !p256dh || !auth) return bad(c, "알림 정보가 올바르지 않아요");
  const u = await me(c);
  if (!u) return bad(c, "로그인이 필요해요", 403);
  await c.env.DB.prepare("INSERT INTO push_sub (endpoint, p256dh, auth, role, student_id) VALUES (?,?,?,'student',?) ON CONFLICT(endpoint) DO UPDATE SET p256dh = excluded.p256dh, auth = excluded.auth, role = 'student', student_id = excluded.student_id, code = NULL").bind(endpoint, p256dh, auth, u.id).run();
  return c.json({ ok: true });
});

app.get("/health", c => c.json({ ok: true }));

app.post("/bookings", async c => {
  const [limited, u] = await Promise.all([rateLimited(c, "booking", 20, 3600), me(c)]);
  if (limited) return bad(c, "잠시 뒤 다시 시도해 주세요", 429);
  if (!u) return bad(c, "로그인이 필요해요", 403);
  const b = await c.req.json().catch(() => ({})) as Record<string, any>;
  const team = clean(b.team, 40), student = clean(b.student, 20), teacher = clean(b.teacher, 20);
  if (!team) return bad(c, "팀명을 적어 주세요");
  if (!student) return bad(c, "대표 학생 이름을 적어 주세요");
  if (!teacher) return bad(c, "담당 선생님을 적어 주세요");
  let room = clean(b.room, 10);
  if (!(rooms as readonly string[]).includes(room)) return bad(c, "호실을 골라 주세요");
  if (room === OTHER) {
    room = clean(b.roomOther, 20);
    if (!room) return bad(c, "기타 호실을 적어 주세요");
  }
  const date = clean(b.date, 10);
  const today = todayKST();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date < today || date > addDays(today, windowDays - 1)) return bad(c, "날짜를 다시 골라 주세요");
  const allowed = slotsFor(date);
  if (!allowed.length) return bad(c, "주말은 담당 선생님께 문의해 주세요");
  const slots = Array.isArray(b.slots) ? [...new Set(b.slots.map(String))] : [];
  if (!slots.length || slots.some(s => !allowed.includes(s))) return bad(c, "시간을 골라 주세요");
  const clash = await fullSlots(c.env.DB, date, room, slots);
  if (clash.length) return bad(c, `${clash.join(", ")}은(는) 이미 수용 팀 수가 다 찼어요`, 409);
  const code = rand(6);
  await c.env.DB.prepare("INSERT INTO booking (code, team, student, teacher, room, date, slots, is_public, student_id) VALUES (?,?,?,?,?,?,?,?,?)").bind(code, team, student, teacher, room, date, JSON.stringify(slots), b.isPublic === false ? 0 : 1, u.id).run();
  c.executionCtx.waitUntil(notify(c.env.DB, { role: "admin" }, { title: "과학실 사용 예약", body: `새 신청이 도착했어요\n${shortDate(date)} · ${room}\n${slots.join(", ")}\n${team} (${student})`, url: "/admin", tag: "new-" + code }));
  return c.json({ code }, 201);
});

// 수락된 신청(팀마다 한 줄)과 선생님이 정한 수용 팀 수. 학생 화면의 남은 자리 계산에 쓴다.
app.get("/taken", async c => {
  const date = clean(c.req.query("date"), 10);
  const [r, l] = await Promise.all([
    c.env.DB.prepare("SELECT room, slots FROM booking WHERE status = 'approved' AND date = ?").bind(date).all<{ room: string; slots: string }>(),
    c.env.DB.prepare("SELECT room, slot, max FROM capacity WHERE date = ?").bind(date).all<{ room: string; slot: string; max: number }>(),
  ]);
  return c.json({ taken: r.results.map(x => ({ room: x.room, slots: JSON.parse(x.slots) })), limits: l.results, defaultMax: DEFAULT_MAX });
});

// 모두에게 보이는 현황. 비공개 신청은 이름·팀·메시지를 가리고 호실·시간·상태만 보인다. 신청 번호는 내보내지 않는다.
app.get("/board", async c => {
  const r = await c.env.DB.prepare("SELECT * FROM booking WHERE date >= date(?, '-60 days') AND status != 'cancelled' ORDER BY date, created_at, id LIMIT 500").bind(todayKST()).all<Row>();
  return c.json({ today: todayKST(), bookings: r.results.map(row => {
    const { code: _code, seen_at: _seen, ...rest } = out(row);
    return row.is_public ? { ...rest, reply: null } : { ...rest, team: "", student: "", teacher: "", reply: null };
  }) });
});

// 신청 번호 찾기는 비공개 신청에만 쓴다. 공개 신청은 번호로 찾지 않는다.
app.get("/lookup", async c => {
  if (await rateLimited(c, "lookup", 30, 600)) return bad(c, "잠시 뒤 다시 시도해 주세요", 429);
  const code = clean(c.req.query("code"), 12).toUpperCase();
  const row = code ? await c.env.DB.prepare("SELECT * FROM booking WHERE code = ? AND is_public = 0").bind(code).first<Row>() : null;
  return c.json({ bookings: row ? [out(row)] : [] });
});

app.get("/mine", async c => {
  const u = await me(c);
  if (!u) return bad(c, "로그인이 필요해요", 403);
  const r = await c.env.DB.prepare("SELECT * FROM booking WHERE student_id = ? ORDER BY date, created_at, id LIMIT 200").bind(u.id).all<Row>();
  return c.json({ bookings: r.results.map(out) });
});

// 학생이 신청 현황을 열어 새 답변을 확인했다고 표시한다(기기가 바뀌어도 다시 뜨지 않는다).
app.post("/mine/seen", async c => {
  const u = await me(c);
  if (!u) return bad(c, "로그인이 필요해요", 403);
  await c.env.DB.prepare("UPDATE booking SET seen_at = decided_at WHERE student_id = ? AND decided_at IS NOT NULL AND (seen_at IS NULL OR seen_at != decided_at)").bind(u.id).run();
  return c.json({ ok: true });
});

app.post("/bookings/:code/cancel", async c => {
  const u = await me(c), code = c.req.param("code").toUpperCase();
  const r = await c.env.DB.prepare("UPDATE booking SET status = 'cancelled', decided_at = datetime('now') WHERE code = ? AND status IN ('pending','approved') AND (is_public = 0 OR student_id = ?)").bind(code, u?.id ?? -1).run();
  return r.meta.changes ? c.json({ ok: true }) : bad(c, "취소할 수 없는 신청이에요", 404);
});

const admin = new Hono<{ Bindings: Bindings }>();
admin.use("*", ownerOnly);

admin.post("/push/subscribe", async c => {
  const b = await c.req.json().catch(() => ({})) as Record<string, any>;
  const endpoint = clean(b.endpoint, 600), p256dh = clean(b.keys?.p256dh, 200), auth = clean(b.keys?.auth, 100);
  if (!endpoint.startsWith("https://") || !p256dh || !auth) return bad(c, "알림 정보가 올바르지 않아요");
  await c.env.DB.prepare("INSERT INTO push_sub (endpoint, p256dh, auth, role) VALUES (?,?,?,'admin') ON CONFLICT(endpoint) DO UPDATE SET p256dh = excluded.p256dh, auth = excluded.auth, role = 'admin', code = NULL").bind(endpoint, p256dh, auth).run();
  return c.json({ ok: true });
});

admin.get("/bookings", async c => {
  const today = todayKST();
  const r = await c.env.DB.prepare("SELECT * FROM booking WHERE date >= ? AND date <= ? AND status != 'cancelled' ORDER BY date, created_at, id").bind(today, addDays(today, windowDays - 1)).all<Row>();
  return c.json({ today, bookings: r.results.map(out) });
});

admin.post("/bookings/:id/decide", async c => {
  const b = await c.req.json().catch(() => ({}) as Record<string, unknown>);
  const decision = b.decision === "approved" ? "approved" : b.decision === "rejected" ? "rejected" : "";
  const reply = clean(b.reply, 500);
  if (!decision) return bad(c, "수락 또는 거절을 골라 주세요");
  if (decision === "rejected" && !reply) return bad(c, "거절하는 이유를 적어 주세요");
  const row = await c.env.DB.prepare("SELECT * FROM booking WHERE id = ?").bind(c.req.param("id")).first<Row>();
  if (!row) return bad(c, "신청을 찾을 수 없어요", 404);
  if (row.status === "cancelled") return bad(c, "학생이 취소한 신청이에요", 409);
  if (decision === "approved") {
    const full = await fullSlots(c.env.DB, row.date, row.room, JSON.parse(row.slots) as string[], row.id);
    if (full.length) return bad(c, `${full.join(", ")}은(는) 정해 둔 수용 팀 수가 이미 다 찼어요. 설정한 팀 수를 늘리면 수락할 수 있어요`, 409);
  }
  let teacherName = "";
  try { teacherName = clean(decodeURIComponent(c.req.header("x-teacher") ?? ""), 12); } catch { /* 무시 */ }
  await c.env.DB.prepare("UPDATE booking SET status = ?, reply = ?, decided_at = datetime('now'), decided_by = ? WHERE id = ?").bind(decision, reply, teacherName || null, row.id).run();
  c.executionCtx.waitUntil(notify(c.env.DB, { studentId: row.student_id ?? -1 }, {
    title: "과학실 사용 예약",
    body: `${decision === "approved" ? "수락됐어요" : "거절됐어요"}\n${shortDate(row.date)} · ${row.room}\n${(JSON.parse(row.slots) as string[]).join(", ")}${reply ? "\n선생님: " + reply : ""}`.slice(0, 220),
    url: "/mine", tag: "dec-" + row.code,
  }));
  return c.json({ ok: true });
});

admin.get("/capacity", async c => {
  const today = todayKST();
  const r = await c.env.DB.prepare("SELECT date, room, slot, max FROM capacity WHERE date >= ? AND date <= ?").bind(today, addDays(today, windowDays - 1)).all();
  return c.json({ defaultMax: DEFAULT_MAX, limits: r.results });
});

admin.post("/capacity", async c => {
  const b = await c.req.json().catch(() => ({})) as Record<string, any>;
  const room = clean(b.room, 20), date = clean(b.date, 10), max = Math.floor(Number(b.max));
  const today = todayKST();
  if (!room) return bad(c, "호실을 골라 주세요");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date < today || date > addDays(today, windowDays - 1)) return bad(c, "날짜를 다시 골라 주세요");
  const allowed = slotsFor(date);
  const slots = Array.isArray(b.slots) ? [...new Set(b.slots.map(String))].filter(s => allowed.includes(s)) : [];
  if (!slots.length) return bad(c, "시간을 하나 이상 골라 주세요");
  if (b.max === null || b.max === "") {
    await c.env.DB.batch(slots.map(s => c.env.DB.prepare("DELETE FROM capacity WHERE date = ? AND room = ? AND slot = ?").bind(date, room, s)));
    return c.json({ ok: true });
  }
  if (!Number.isFinite(max) || max < 1 || max > 20) return bad(c, "팀 수는 1~20 사이로 적어 주세요");
  await c.env.DB.batch(slots.map(s => c.env.DB.prepare("INSERT INTO capacity (date, room, slot, max) VALUES (?,?,?,?) ON CONFLICT(date, room, slot) DO UPDATE SET max = excluded.max").bind(date, room, s, max)));
  return c.json({ ok: true });
});

admin.get("/export", async c => {
  const r = await c.env.DB.prepare("SELECT created_at, date, room, slots, team, student, teacher, status, decided_by, reply, is_public FROM booking ORDER BY created_at, id").all<Record<string, any>>();
  return c.json({ rows: r.results.map(x => ({ ...x, slots: (JSON.parse(x.slots) as string[]).join(" ") })) });
});

// 새 학년 시작: 학생 계정, 모든 신청, 수용 팀 수, 학생 알림 기기를 지운다. 선생님 알림 기기는 남긴다.
admin.post("/reset-year", async c => {
  const b = await c.req.json().catch(() => ({})) as Record<string, any>;
  if (b.confirm !== "초기화") return bad(c, "확인 글자를 정확히 적어 주세요");
  await c.env.DB.batch([
    c.env.DB.prepare("DELETE FROM booking"),
    c.env.DB.prepare("DELETE FROM capacity"),
    c.env.DB.prepare("DELETE FROM student_session"),
    c.env.DB.prepare("DELETE FROM student"),
    c.env.DB.prepare("DELETE FROM push_sub WHERE role = 'student'"),
  ]);
  return c.json({ ok: true });
});

app.route("/admin", admin);
export default app;
