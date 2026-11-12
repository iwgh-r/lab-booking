import { ChevronLeft, ChevronRight, Clock, Users, X } from "lucide-react";
import { useEffect, useState } from "react";
import Shell from "../components/Shell";
import { PageHeader } from "../components/ui";
import { content } from "../content";
import { api } from "../lib/api";
import { addDays, dayLabel, hm, me, today } from "../lib/me";

type Booking = { id: number; room: string; start_min: number; end_min: number; title: string; booker: string };
const [OPEN, CLOSE] = content.roomHours, STEP = content.roomSlotMinutes;
const slots = Array.from({ length: ((CLOSE - OPEN) * 60) / STEP }, (_, i) => OPEN * 60 + i * STEP);
const H = 30; // 한 칸(30분) 높이 px
const tint = (c: string, p: number) => `color-mix(in oklab, ${c} ${p}%, var(--color-surface))`;

export default function Rooms() {
  const [date, setDate] = useState(today());
  const [rows, setRows] = useState<Booking[]>([]);
  const [sheet, setSheet] = useState<{ room: string; start: number } | null>(null);
  const [ask, setAsk] = useState<Booking | null>(null);
  const [form, setForm] = useState({ title: "", minutes: 60, booker: me.get().name });
  const [msg, setMsg] = useState("");
  const [now, setNow] = useState(nowMin());
  const keys = me.keys();
  const load = () => api<{ rows: Booking[] }>(`/api/rooms?date=${date}`).then(d => setRows(d.rows)).catch(() => setRows([]));
  useEffect(() => { load(); }, [date]);
  useEffect(() => { const t = setInterval(() => setNow(nowMin()), 60_000); return () => clearInterval(t); }, []);
  useEffect(() => {
    if (!sheet && !ask) return;
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { setSheet(null); setAsk(null); } };
    addEventListener("keydown", esc); return () => removeEventListener("keydown", esc);
  }, [sheet, ask]);

  const busyAt = (room: string, m: number) => rows.find(b => b.room === room && b.start_min <= m && m < b.end_min);
  const freeUntil = (room: string, m: number) => Math.min(CLOSE * 60, ...rows.filter(b => b.room === room && b.start_min > m).map(b => b.start_min));
  async function book(e: React.FormEvent) {
    e.preventDefault();
    if (!sheet) return;
    const booker = form.booker.trim();
    if (!booker) return setMsg("예약자 이름을 적어 주세요");
    try {
      const r = await api<{ id: number; cancelKey: string }>("/api/rooms/book", { method: "POST", body: JSON.stringify({ room: sheet.room, date, start: sheet.start, end: sheet.start + form.minutes, title: form.title, booker }) });
      me.addKey(r.id, r.cancelKey); const who = me.get(); if (who.name !== booker) me.set({ ...who, name: booker });
      setSheet(null); setForm({ title: "", minutes: 60, booker }); setMsg(""); load();
    } catch (err) { setMsg(err instanceof Error ? err.message : "예약하지 못했어요"); }
  }
  async function cancel(b: Booking) {
    await api(`/api/rooms/${b.id}`, { method: "DELETE", headers: { "x-cancel-key": keys[b.id] ?? "" } }).catch(() => {});
    setAsk(null); load();
  }
  const days = Array.from({ length: 14 }, (_, i) => addDays(today(), i));
  const isToday = date === today();
  const room = sheet && content.rooms.find(r => r.id === sheet.room);

  return (
    <Shell>
      <PageHeader title="회의실" description={`${dayLabel(date)} · 빈 칸을 누르면 그 시간부터 예약해요`}
        action={<div className="hidden items-center sm:flex">
          <button className="btn btn-line !px-2.5" aria-label="전날" disabled={date === today()} onClick={() => setDate(addDays(date, -1))}><ChevronLeft size={18} /></button>
          <button className="btn btn-line -ml-px" onClick={() => setDate(today())}>오늘</button>
          <button className="btn btn-line -ml-px !px-2.5" aria-label="다음 날" disabled={date === days[days.length - 1]} onClick={() => setDate(addDays(date, 1))}><ChevronRight size={18} /></button>
        </div>} />
      <div className="fade-up -mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 md:-mx-6 md:px-6" style={{ animationDelay: "60ms" }} role="group" aria-label="날짜">
        {days.map((d, i) => {
          const wd = new Date(d + "T00:00:00Z").getUTCDay();
          const weekend = wd === 0 || wd === 6;
          return (
            <button key={d} aria-pressed={d === date} onClick={() => setDate(d)}
              className={`flex w-[52px] shrink-0 flex-col items-center border py-1.5 transition-colors ${d === date ? "border-accent bg-accent text-on-accent" : "border-line bg-surface hover:border-line-strong"}`}>
              <span className={`text-[11px] font-semibold ${d === date ? "text-on-accent/70" : weekend ? "text-danger/80" : "text-ink-3"}`}>{i === 0 ? "오늘" : "일월화수목금토"[wd]}</span>
              <span className="text-[17px] font-semibold">{Number(d.slice(8))}</span>
            </button>
          );
        })}
      </div>

      <div className="fade-up grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_260px]" style={{ animationDelay: "120ms" }}>
        <div className="card overflow-x-auto">
          <div className="grid min-w-[360px]" style={{ gridTemplateColumns: `52px repeat(${content.rooms.length}, minmax(96px, 1fr))` }}>
            <div className="sticky top-0 z-20 border-b border-line-strong bg-surface" />
            {content.rooms.map(r => (
              <div key={r.id} className="sticky top-0 z-20 border-b border-l border-line-strong bg-surface px-2 py-2.5 text-center md:px-3 md:text-left">
                <div className="flex items-center justify-center gap-1.5 text-[14px] font-semibold md:justify-start"><i className="h-2.5 w-2.5 shrink-0" style={{ background: r.color }} />{r.name}</div>
                <div className="mt-0.5 flex items-center justify-center gap-1 text-[12px] text-ink-3 md:justify-start"><Users size={12} aria-hidden /><span>{r.seats}인<span className="hidden md:inline">, {r.floor}</span></span></div>
              </div>
            ))}
            {slots.map(m => (
              <div key={m} className="contents">
                <div className="relative pr-2 text-right text-[11px] text-ink-3" style={{ height: H }}>{m % 60 === 0 && <span className={`relative ${m === OPEN * 60 ? "top-0.5" : "-top-[7px]"}`}>{hm(m)}</span>}</div>
                {content.rooms.map(r => {
                  const b = busyAt(r.id, m);
                  const line = m % 60 === 0 ? "border-t border-line" : "border-t border-dashed border-line/70";
                  const nowLine = isToday && now >= m && now < m + STEP && <span className="pointer-events-none absolute inset-x-0 z-10 h-0.5 bg-danger" style={{ top: ((now - m) / STEP) * H }} aria-hidden />;
                  if (b && b.start_min !== m) return <div key={r.id} className={`relative border-l border-line ${line}`} style={{ height: H }}>{nowLine}</div>;
                  if (b) {
                    const mine = !!keys[b.id];
                    return (
                      <div key={r.id} className={`relative border-l border-line ${line}`} style={{ height: H }}>
                        <div className="absolute inset-x-1 top-0.5 z-[5] overflow-hidden px-2 py-1"
                          style={{ height: ((b.end_min - b.start_min) / STEP) * H - 4, background: mine ? r.color : tint(r.color, 24), color: mine ? "#fff" : "var(--color-ink)", boxShadow: `inset 3px 0 0 ${r.color}` }}>
                          <div className="line-clamp-2 pr-5 text-[13px] leading-[1.25] font-semibold break-keep" title={b.title}>{b.title}</div>
                          <div className={`truncate text-[11px] ${mine ? "text-white/80" : "text-ink-2"}`}>{b.booker}, {hm(b.start_min)}–{hm(b.end_min)}</div>
                          {mine && <button onClick={() => setAsk(b)} className="absolute top-1 right-1 grid h-6 w-6 place-items-center bg-black/20 hover:bg-black/40" aria-label={`${b.title} 예약 취소`}><X size={13} /></button>}
                        </div>
                        {nowLine}
                      </div>
                    );
                  }
                  const past = isToday && m + STEP <= now;
                  if (past) return <div key={r.id} className={`slot-past relative border-l border-line ${line}`} style={{ height: H }} aria-hidden>{nowLine}</div>;
                  return (
                    <button key={r.id} onClick={() => { setSheet({ room: r.id, start: m }); setMsg(""); setForm(f => ({ ...f, minutes: Math.min(f.minutes, freeUntil(r.id, m) - m) || STEP })); }} aria-label={`${r.name} ${hm(m)} 예약`}
                      className={`group relative border-l border-line ${line} hover:bg-accent/[.05]`} style={{ height: H }}>
                      <span className="hidden text-[11px] font-semibold text-accent/80 group-hover:inline">{hm(m)}</span>{nowLine}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
          {msg && !sheet && <p className="border-t border-line px-4 py-3 text-[14px] text-danger" role="alert">{msg}</p>}
        </div>

        <aside className="space-y-4 xl:sticky xl:top-6">
          <div className="card p-4">
            <h2 className="text-[14px] font-semibold">이 날 남은 시간</h2>
            <ul className="mt-3 space-y-3">
              {content.rooms.map(r => {
                const used = rows.filter(b => b.room === r.id).reduce((a, b) => a + b.end_min - b.start_min, 0), total = (CLOSE - OPEN) * 60;
                return (
                  <li key={r.id}>
                    <div className="flex justify-between text-[13px]"><span className="font-semibold">{r.name}</span><span className="text-ink-2">{fmtH(total - used)} 비어 있음</span></div>
                    <div className="mt-1.5 h-1.5 overflow-hidden bg-ground-2"><div className="h-full" style={{ width: `${(used / total) * 100}%`, background: r.color }} /></div>
                  </li>
                );
              })}
            </ul>
          </div>
          <ul className="flex flex-wrap gap-x-4 gap-y-2 px-1 text-[12px] text-ink-2 xl:flex-col">
            <li className="flex items-center gap-2"><i className="h-3 w-5 bg-ink-2" />내가 한 예약 (눌러서 취소)</li>
            <li className="flex items-center gap-2"><i className="h-3 w-5 bg-ink-2/20 shadow-[inset_3px_0_0_var(--color-ink-2)]" />다른 사람 예약</li>
            <li className="flex items-center gap-2"><i className="h-0.5 w-5 bg-danger" />지금</li>
          </ul>
        </aside>
      </div>

      {sheet && room && (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/60 sm:items-center" onClick={() => setSheet(null)}>
          <form role="dialog" aria-modal="true" aria-label="회의실 예약" onClick={e => e.stopPropagation()} onSubmit={book} className="rise w-full max-w-md overflow-hidden border border-line bg-raised pb-[env(safe-area-inset-bottom)]">
            <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-4" style={{ boxShadow: `inset 0 3px 0 ${room.color}` }}>
              <div><h2 className="text-[18px] font-semibold">{room.name}</h2><p className="mt-0.5 flex items-center gap-1.5 text-[14px] text-ink-2"><Clock size={14} aria-hidden />{dayLabel(date)} {hm(sheet.start)}부터, {room.seats}인실</p></div>
              <button type="button" className="grid h-9 w-9 place-items-center text-ink-3 hover:bg-ground-2 hover:text-ink" aria-label="닫기" onClick={() => setSheet(null)}><X size={18} /></button>
            </div>
            <div className="space-y-4 px-5 py-5">
              <label className="block"><span className="label mb-1.5">회의 이름 <span className="req">*</span></span><input autoFocus className="field" maxLength={40} placeholder="예: 주간 회의" value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} /></label>
              <label className="block"><span className="label mb-1.5">예약자 <span className="req">*</span></span><input className="field" maxLength={20} autoComplete="name" placeholder="예: 김하늘" value={form.booker} onChange={e => setForm({ ...form, booker: e.target.value })} /></label>
              <fieldset><legend className="label mb-1.5">얼마나</legend><div className="flex flex-wrap gap-1.5">{[30, 60, 90, 120].map(n => <button type="button" key={n} className="opt" aria-pressed={form.minutes === n} disabled={sheet.start + n > freeUntil(sheet.room, sheet.start)} onClick={() => setForm({ ...form, minutes: n })}>{n < 60 ? `${n}분` : `${n / 60}시간`}</button>)}</div></fieldset>
              {msg && <p className="text-[14px] font-semibold text-danger" role="alert">{msg}</p>}
              <button className="btn btn-accent w-full" disabled={!form.title.trim() || !form.booker.trim()}>{hm(sheet.start)}–{hm(sheet.start + form.minutes)} 예약</button>
            </div>
          </form>
        </div>
      )}
      {ask && (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/60 sm:items-center" onClick={() => setAsk(null)}>
          <div role="alertdialog" aria-modal="true" aria-label="예약 취소" onClick={e => e.stopPropagation()} className="rise w-full max-w-sm border border-line bg-raised p-5 pb-[max(20px,env(safe-area-inset-bottom))]">
            <h2 className="text-[17px] font-semibold">「{ask.title}」 예약을 취소할까요?</h2>
            <p className="mt-1 text-[14px] text-ink-2">{hm(ask.start_min)}–{hm(ask.end_min)} 자리가 다른 사람에게 열려요.</p>
            <div className="mt-5 grid grid-cols-2 gap-2"><button className="btn btn-line" onClick={() => setAsk(null)}>그대로 두기</button><button className="btn btn-seal" onClick={() => cancel(ask)}>예약 취소</button></div>
          </div>
        </div>
      )}
    </Shell>
  );
}
const nowMin = () => { const n = new Date(Date.now() + 9 * 3600e3); return n.getUTCHours() * 60 + n.getUTCMinutes(); };
const fmtH = (m: number) => (m % 60 ? `${Math.floor(m / 60)}시간 ${m % 60}분` : `${m / 60}시간`);
