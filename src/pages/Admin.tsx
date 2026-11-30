import { useNavigate } from "react-router";
import { pushSupported, register } from "../lib/push";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BellRing, CalendarDays, LogOut, Rows3, Settings as Cog, X } from "lucide-react";
import AdminList from "../components/AdminList";
import InstallButton from "../components/InstallButton";
import Settings from "../components/Settings";
import CapacityPanel from "../components/CapacityPanel";
import { addDays, shortDate, slotsFor, statusText, weekdayName, weekdayOf, windowDates } from "../content";
import { ApiError } from "../lib/api";
import { getTeacher, getToken, ownerApi, setTeacher, setToken } from "../lib/admin";
import type { Booking } from "../lib/mine";

const kst = (utc: string) => { const d = new Date(Date.parse(utc.replace(" ", "T") + "Z") + 9 * 36e5); return `${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일 ${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}`; };

export default function Admin() {
  const [authed, setAuthed] = useState(!!getToken() && !!getTeacher());
  const [data, setData] = useState<{ today: string; bookings: Booking[] } | null>(null);
  const [bad, setBad] = useState(false);
  const [date, setDate] = useState(""), [view, setView] = useState<"day" | "week">("day");
  const [open, setOpen] = useState<number | null>(null), [list, setList] = useState(false), [cfg, setCfg] = useState(false), [, bump] = useState(0);
  const [toast, setToast] = useState("");
  const lastPending = useRef<number | null>(null);
  const nav = useNavigate();
  const [pushOn, setPushOn] = useState(() => pushSupported() && Notification.permission === "granted" && localStorage.getItem("lab.adminPush") === "1");
  const [pushMsg, setPushMsg] = useState("");
  async function enablePush() {
    setPushMsg("");
    try { if (await register({ admin: true })) { localStorage.setItem("lab.adminPush", "1"); setPushOn(true); } else setPushMsg("알림이 허용되지 않았어요. 주소창 옆 설정에서 허용해 주세요."); }
    catch { setPushMsg("알림을 켜지 못했어요. 잠시 뒤 다시 눌러 주세요."); }
  }

  const load = useCallback(async () => {
    if (!getToken()) return;
    try {
      const r = await ownerApi<{ today: string; bookings: Booking[] }>("/api/admin/bookings");
      setData(r); setBad(false);
      const n = r.bookings.filter(b => b.status === "pending").length;
      if (lastPending.current !== null && n > lastPending.current) setToast(`새 신청이 ${n - lastPending.current}건 들어왔어요`);
      lastPending.current = n;
      setDate(d => d || r.today);
    } catch (e) { if (e instanceof ApiError && e.status === 404) { setBad(true); setToken(""); setAuthed(false); } }
  }, []);
  useEffect(() => { if (!authed) return; load(); const t = setInterval(load, 15000); return () => clearInterval(t); }, [authed, load]);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(""), 6000); return () => clearTimeout(t); }, [toast]);

  const bookings = data?.bookings ?? [];
  const pending = bookings.filter(b => b.status === "pending").sort((a, b) => (a.created_at < b.created_at ? -1 : a.created_at > b.created_at ? 1 : a.id - b.id));
  useEffect(() => { document.title = pending.length ? `(${pending.length}) 과학실 예약 관리` : "과학실 예약 관리"; }, [pending.length]);

  if (!authed) return <Login bad={bad} onDone={() => { setAuthed(true); setBad(false); }} />;
  if (!data) return <main className="p-6 text-sub">불러오는 중…</main>;

  const dates = windowDates(data.today);
  const byDate = (d: string) => bookings.filter(b => b.date === d);
  const sel = bookings.find(b => b.id === open) ?? null;

  const todayOk = byDate(data.today).filter(b => b.status === "approved").length;
  return (
    <main className="max-w-6xl mx-auto px-4 py-5">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-xl sm:text-2xl font-extrabold flex items-center gap-2"><CalendarDays className="text-accent" aria-hidden /> 과학실 예약 관리</h1>
        <div className="flex items-center gap-2 flex-wrap justify-end"><InstallButton /><span className="text-sm text-sub hidden sm:inline"><b className="text-ink">{getTeacher()}</b> 선생님</span>
          <button className="btn ghost small" onClick={() => setList(v => !v)}><Rows3 size={16} aria-hidden /> {list ? "시간표로 보기" : "리스트로 보기"}</button>
          <button className="btn ghost small" onClick={() => setCfg(true)}><Cog size={16} aria-hidden /> 설정</button>
          <button className="btn ghost small" onClick={() => { setToken(""); nav("/"); }}><LogOut size={16} aria-hidden /> 나가기</button></div>
      </div>

      {toast && <div className="mt-3 bg-accent-soft text-accent rounded-xl px-4 py-3 font-bold flex items-center gap-2" role="status"><BellRing size={18} aria-hidden /> {toast}</div>}


      <div className="grid grid-cols-3 gap-3 mt-4">
        <Stat label="답변 대기" value={pending.length} tone="text-wait" />
        <Stat label="오늘 수락" value={todayOk} tone="text-ok" />
        <Stat label="14일 전체 신청" value={bookings.length} tone="text-ink" />
      </div>

      {list ? <AdminList list={bookings} onOpen={setOpen} /> :
      <div className="grid md:grid-cols-[310px_1fr] gap-5 mt-5 items-start">
        <aside className="grid gap-5 md:sticky md:top-4">
          <Calendar today={data.today} dates={dates} date={date} onPick={setDate} byDate={byDate} />
          <section className="card p-4" aria-label="답변을 기다리는 신청">
            <h2 className="font-extrabold">답변 기다리는 신청</h2>
            {pending.length === 0 ? <p className="text-sub text-sm mt-2">모두 처리했어요.</p> : (
              <ul className="mt-2 divide-y divide-line">
                {pending.map(b => (
                  <li key={b.id}><button className="w-full text-left py-2.5 px-1 hover:bg-paper cursor-pointer rounded-lg bg-transparent" onClick={() => { setDate(b.date); setOpen(b.id); }}>
                    <div className="flex justify-between gap-2"><b>{shortDate(b.date)}</b><span className="text-sm text-sub">{b.room}</span></div>
                    <div className="text-sm text-sub">{b.slots.join(", ")} · {b.team}</div>
                  </button></li>
                ))}
              </ul>
            )}
          </section>
          <CapacityPanel date={date} bookings={bookings} />
        </aside>

        <section aria-label="시간표">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h2 className="text-xl font-extrabold">{view === "day" ? <>{shortDate(date)}{date === data.today && <span className="ml-2 text-sm text-accent">오늘</span>}</> : "주별 시간표"}</h2>
            <div className="flex rounded-lg overflow-hidden border border-line bg-white" role="group" aria-label="보기 방식">
              {([["day", "하루"], ["week", "주별"]] as const).map(([v, l]) => <button key={v} aria-pressed={view === v} onClick={() => setView(v)} className={`px-4 min-h-[40px] font-bold cursor-pointer ${view === v ? "bg-accent text-white" : "bg-white text-sub"}`}>{l}</button>)}
            </div>
          </div>
          {view === "day" ? <DayTable date={date} list={byDate(date)} onOpen={setOpen} /> : (
            <div className="grid gap-6 mt-3">
              {weekOf(date, dates).filter(d => slotsFor(d).length).map(d => (
                <div key={d}><h3 className="font-extrabold mb-1.5"><button className="cursor-pointer bg-transparent hover:text-accent" onClick={() => { setDate(d); setView("day"); }}>{shortDate(d)}{d === data.today && " · 오늘"}</button></h3><DayTable date={d} list={byDate(d)} onOpen={setOpen} /></div>
              ))}
            </div>
          )}
        </section>
      </div>}

      {cfg && <Settings onClose={() => setCfg(false)} pushOn={pushOn} pushMsg={pushMsg} enablePush={enablePush} onReset={() => { setOpen(null); load(); }} onRename={() => bump(n => n + 1)} />}

      {sel && <Detail b={sel} all={bookings} onClose={() => setOpen(null)} onDone={() => { setOpen(null); load(); }} />}
    </main>
  );
}

function Stat({ label, value, tone }: { label: string; value: number; tone: string }) {
  return <div className="card px-4 py-3"><div className="text-sm text-sub relative">{label}</div><div className={`text-3xl font-extrabold leading-tight ${tone}`}>{value}<span className="text-base font-bold ml-0.5">건</span></div></div>;
}

const weekOf = (date: string, win: string[]) => { const s = addDays(date, -weekdayOf(date)); return Array.from({ length: 7 }, (_, i) => addDays(s, i)).filter(d => win.includes(d)); };

function Login({ bad, onDone }: { bad: boolean; onDone: () => void }) {
  const [pw, setPw] = useState(""), [nm, setNm] = useState(getTeacher());
  return (
    <main className="max-w-sm mx-auto px-4 py-16">
      <div className="flex justify-end mb-3"><InstallButton /></div>
      <form className="card p-6 grid gap-4" onSubmit={e => { e.preventDefault(); if (pw.trim() && nm.trim()) { setToken(pw.trim()); setTeacher(nm.trim().slice(0, 12)); onDone(); } }}>
        <h1 className="text-xl font-extrabold">선생님 확인</h1>
        <div><label className="label" htmlFor="nm">선생님 성함 *</label><input id="nm" className="input" value={nm} onChange={e => setNm(e.target.value)} placeholder="예: 박민수" maxLength={12} autoFocus /><p className="text-xs text-sub mt-1">수락·거절한 선생님으로 학생에게 보여요.</p></div>
        <div><label className="label" htmlFor="pw">관리 비밀번호</label><input id="pw" type="password" className="input" value={pw} onChange={e => setPw(e.target.value)} />
          {bad && <p className="err" role="alert">비밀번호가 맞지 않아요.</p>}</div>
        <button className="btn">들어가기</button>
      </form>
    </main>
  );
}

function Calendar({ today, dates, date, onPick, byDate }: { today: string; dates: string[]; date: string; onPick: (d: string) => void; byDate: (d: string) => Booking[] }) {
  const weeks = useMemo(() => {
    const start = addDays(dates[0], -weekdayOf(dates[0]));
    const n = Math.ceil((Date.parse(dates[dates.length - 1]) - Date.parse(start)) / 864e5 / 7 + 0.01);
    return Array.from({ length: n }, (_, w) => Array.from({ length: 7 }, (_, i) => addDays(start, w * 7 + i)));
  }, [dates]);
  return (
    <section className="card p-3" aria-label="달력">
      <div className="grid grid-cols-7 text-center text-xs font-bold text-sub mb-1">{weekdayName.map((w, i) => <div key={w} className={i === 0 ? "text-no" : ""}>{w}</div>)}</div>
      {weeks.map((wk, i) => (
        <div key={i} className="grid grid-cols-7 gap-1 mb-1">
          {wk.map(d => {
            const inWin = dates.includes(d), list = byDate(d), p = list.filter(b => b.status === "pending").length, a = list.filter(b => b.status === "approved").length;
            return (
              <button key={d} disabled={!inWin} onClick={() => onPick(d)} aria-pressed={date === d} aria-label={`${shortDate(d)} 대기 ${p}건 수락 ${a}건`}
                className={`h-[52px] rounded-lg text-sm flex flex-col items-center justify-start pt-1 ${inWin ? "mark cursor-pointer" : "bg-transparent text-[#b4bcc6] cursor-default"} ${date === d ? "!bg-accent !text-white" : ""}`}>
                <span className={`font-bold leading-6 ${d === today && date !== d ? "text-accent underline underline-offset-2" : ""}`}>{+d.slice(8, 10)}</span>
                {inWin && (
                  <span className="flex gap-0.5 text-[10px] font-extrabold leading-none h-4 items-center">
                    {p > 0 && <span className="bg-wait text-white rounded-full min-w-4 h-4 px-1 inline-flex items-center justify-center">{p}</span>}
                    {a > 0 && <span className="bg-ok text-white rounded-full min-w-4 h-4 px-1 inline-flex items-center justify-center">{a}</span>}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      ))}
      <p className="text-xs text-sub mt-2 leading-relaxed"><span className="mark px-1.5 rounded">노란 칸</span> 오늘부터 14일 · <span className="inline-block w-3 h-3 rounded-full bg-wait align-middle" /> 대기 <span className="inline-block w-3 h-3 rounded-full bg-ok align-middle ml-1" /> 수락</p>
    </section>
  );
}

const bar: Record<string, string> = { pending: "border-l-wait bg-[#fffaf0]", approved: "border-l-ok bg-[#f2fbf5]", rejected: "border-l-[#c9ced6] bg-paper opacity-70" };

function DayTable({ date, list, onOpen }: { date: string; list: Booking[]; onOpen: (id: number) => void }) {
  const slots = slotsFor(date);
  if (!slots.length) return <p className="card flat p-5 mt-3 text-sub">주말은 신청을 받지 않아요. 담당 선생님께 직접 문의하는 날이에요.</p>;
  return (
    <div className="card mt-3 overflow-hidden">
      {slots.map((s, i) => {
        const here = list.filter(b => b.slots.includes(s));
        return (
          <div key={s} className={`grid grid-cols-[4.5rem_1fr] ${i ? "border-t border-line" : ""}`}>
            <div className="bg-paper px-3 py-3 font-extrabold text-sm border-r border-line">{s}</div>
            <div className="p-2 grid gap-2 sm:grid-cols-2 content-start min-h-[56px]">
              {here.length === 0 && <span className="text-[#9aa3ae] text-sm px-1 py-2">비어 있어요</span>}
              {here.map(b => (
                <button key={b.id} onClick={() => onOpen(b.id)} className={`text-left rounded-lg border border-line border-l-4 px-3 py-2 cursor-pointer hover:shadow-md transition-shadow ${bar[b.status]}`}>
                  <div className="flex items-center justify-between gap-2"><b>{b.room}</b><span className={`badge ${b.status}`}>{statusText(b)}</span></div>
                  <div className="text-sm text-sub truncate">{b.team} · {b.student}</div>
                </button>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function Detail({ b, all, onClose, onDone }: { b: Booking; all: Booking[]; onClose: () => void; onDone: () => void }) {
  const [reply, setReply] = useState(b.reply ?? ""), [err, setErr] = useState(""), [busy, setBusy] = useState(false);
  const clash = all.filter(o => o.id !== b.id && o.status === "approved" && o.date === b.date && o.room === b.room && o.slots.some(s => b.slots.includes(s)));
  async function decide(decision: "approved" | "rejected") {
    setErr("");
    if (decision === "rejected" && !reply.trim()) return setErr("거절하는 이유를 적어 주세요. 학생에게 그대로 전달돼요.");
    setBusy(true);
    try { await ownerApi(`/api/admin/bookings/${b.id}/decide`, { method: "POST", body: JSON.stringify({ decision, reply }) }); onDone(); }
    catch (e) { setErr((e as Error).message); setBusy(false); }
  }
  return (
    <div className="fixed inset-0 z-30 bg-black/45 flex items-end sm:items-center justify-center p-0 sm:p-4" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label="신청 내용" className="bg-white w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl p-5 max-h-[92vh] overflow-auto rise" onClick={e => e.stopPropagation()}>
        <div className="flex justify-between items-start gap-2">
          <h2 className="text-xl font-extrabold">{shortDate(b.date)} · {b.room}</h2>
          <button className="p-2 -m-2 cursor-pointer" onClick={onClose} aria-label="닫기"><X /></button>
        </div>
        <dl className="mt-3 grid grid-cols-[5.5rem_1fr] gap-y-1.5">
          <dt className="text-sub">시간</dt><dd className="font-bold">{b.slots.join(", ")}</dd>
          <dt className="text-sub">팀명</dt><dd>{b.team}</dd>
          <dt className="text-sub">대표 학생</dt><dd>{b.student}</dd>
          <dt className="text-sub">담당 선생님</dt><dd>{b.teacher}</dd>
          <dt className="text-sub">신청한 때</dt><dd>{kst(b.created_at)}</dd>
          <dt className="text-sub">상태</dt><dd><span className={`badge ${b.status}`}>{statusText(b)}</span>{b.decided_at && <span className="text-sm text-sub"> {kst(b.decided_at)}</span>}</dd>
        </dl>
        {clash.length > 0 && <p className="mt-3 bg-red-50 text-no rounded-lg px-3 py-2 font-semibold">같은 호실·시간에 이미 수락한 신청이 있어요: {clash.map(c => `${c.team}(${c.slots.join(",")})`).join(", ")}</p>}
        <label className="label mt-4" htmlFor="reply">학생에게 보낼 메시지 <span className="font-normal text-sub">(거절할 때는 필수)</span></label>
        <textarea id="reply" className="input" rows={3} value={reply} onChange={e => setReply(e.target.value)} placeholder="예: 그날 실험 준비 때문에 어려워요. 다음 날로 다시 신청해 주세요." maxLength={500} />
        {err && <p className="err font-semibold" role="alert">{err}</p>}
        <div className="grid grid-cols-2 gap-2 mt-4">
          <button className="btn danger" disabled={busy} onClick={() => decide("rejected")}>거절하기</button>
          <button className="btn" disabled={busy} onClick={() => decide("approved")}>수락하기</button>
        </div>
        <p className="text-xs text-sub mt-2">보내면 학생의 ‘내 신청’에 결과와 메시지가 표시돼요.</p>
      </div>
    </div>
  );
}

