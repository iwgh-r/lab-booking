import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useOutletContext } from "react-router";
import { ListChecks, Lock, UserRound, MessageSquareText, Search } from "lucide-react";
import { statusText, statusLabel, shortDate, weekdayName, weekdayOf, windowDates } from "../content";
import { api } from "../lib/api";
import { type Booking, useMine } from "../lib/mine";

type Pub = Omit<Booking, "code">;
const TABS = ["pending", "approved", "rejected"] as const;

function Card({ b, m, fresh, today, cancel, onOpen }: { b: Pub; m?: Booking; fresh: boolean; today: string; cancel: (b: Booking) => void; onOpen: (b: Pub, m?: Booking) => void }) {
  return (
    <article data-s={b.status} role="button" tabIndex={0} aria-label="신청 내용 보기" onClick={() => onOpen(b, m)} onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onOpen(b, m); } }} className={`cursor-pointer card p-4 pl-5 ${fresh ? "ring-1 ring-[#f0c6b0]" : ""}`}>
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="font-extrabold text-lg">{b.room} <span className="text-sub font-bold text-base">· {b.slots.join(", ")}</span></h3>
          {b.is_public || m ? <p className="font-semibold">{b.is_public ? b.team : m?.team} <span className="text-sub font-normal">({b.is_public ? b.student : m?.student}) · 담당 {b.is_public ? b.teacher : m?.teacher}</span></p>
            : <p className="text-sub flex items-center gap-1"><Lock size={15} aria-hidden /> 비공개 신청</p>}
        </div>
        <span className={`badge ${b.status}`}>{statusText(b)}</span>
      </div>
      {m && <p className="mt-2 text-sm"><b className="bg-accent-soft text-accent rounded-full px-2.5 py-0.5">내 신청</b>{!m.is_public && <span className="text-sub"> · 비공개</span>}</p>}
      {m?.reply && (
        <div className={`mt-3 rounded-xl border border-line px-3 py-2.5 flex gap-2 ${b.status === "rejected" ? "bg-red-50" : "bg-accent-soft"}`}>
          <MessageSquareText size={18} className="mt-1 shrink-0" aria-hidden />
          <div><div className="text-sm font-extrabold">선생님 메시지</div><p className="whitespace-pre-wrap">{m.reply}</p></div>
        </div>
      )}
      {m && (m.status === "pending" || m.status === "approved") && m.date >= today && <button className="btn ghost small mt-3" onClick={e => { e.stopPropagation(); cancel(m); }}>신청 취소</button>}
    </article>
  );
}

export default function Mine() {
  const { bookings: mine, markSeen, reload, unseen } = useOutletContext<ReturnType<typeof useMine> & { student: ReturnType<typeof import("../lib/student").useStudent> }>();
  const [all, setAll] = useState<Pub[] | null>(null), [today, setToday] = useState("");
  const [when, setWhen] = useState<"upcoming" | "past">("upcoming");
  const [tab, setTab] = useState<(typeof TABS)[number]>("pending");
  const [view, setView] = useState<{ b: Pub; m?: Booking } | null>(null);
  const [onlyMine, setOnlyMine] = useState(false);
  const [day, setDay] = useState(""), [q, setQ] = useState("");
  const [code, setCode] = useState(""), [found, setFound] = useState<Booking | null>(null), [msg, setMsg] = useState("");
  const [freshIds, setFreshIds] = useState<Set<number>>(new Set());
  useEffect(() => { if (unseen.length) setFreshIds(f => new Set([...f, ...unseen.map(b => b.id)])); }, [unseen]);
  const fresh = freshIds;
  const own = useMemo(() => new Map((mine ?? []).map(b => [b.id, b])), [mine]);

  const load = useCallback(() => api<{ today: string; bookings: Pub[] }>("/api/board").then(r => { setAll(r.bookings); setToday(r.today); }).catch(() => setAll(a => a ?? [])), []);
  useEffect(() => { load(); const t = setInterval(load, 20000); return () => clearInterval(t); }, [load]);
  useEffect(() => { if (!unseen.length) return; const t = setTimeout(markSeen, 1500); return () => clearTimeout(t); }, [markSeen, unseen.length]);
  useEffect(() => setDay(""), [when]);
  useEffect(() => { reload(); }, [reload]);

  const squash = (v: string) => v.replace(/\s+/g, "").toLowerCase();
  const term = squash(q);
  const inWhen = (onlyMine ? (mine ?? []) : (all ?? [])).filter(b => (when === "past" ? b.date < today : b.date >= today));
  const pastDays = [...new Set(inWhen.map(b => b.date))].sort().reverse();
  const dayChips = when === "upcoming" ? windowDates(today || undefined) : pastDays;
  const match = (b: Pub) => (!day || b.date === day) && (!term || [b.team, b.student].some(v => squash(v).includes(term)));
  const shown = inWhen.filter(match);
  const count = (s: string) => shown.filter(b => b.status === s).length;
  const list = shown.filter(b => b.status === tab);
  if (when === "past") list.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.id - b.id));
  const groups = list.reduce<[string, Pub[]][]>((acc, b) => { const g = acc[acc.length - 1]; g && g[0] === b.date ? g[1].push(b) : acc.push([b.date, [b]]); return acc; }, []);

  async function find(e: React.FormEvent) {
    e.preventDefault();
    const c = code.trim().toUpperCase();
    setFound(null); setMsg("");
    if (c.length < 4) return setMsg("신청 번호 6자리를 입력해 주세요.");
    try {
      const r = await api<{ bookings: Booking[] }>(`/api/lookup?code=${c}`);
      if (!r.bookings.length) return setMsg("그 번호의 비공개 신청이 없어요. 번호를 다시 확인해 주세요.");
      setFound(r.bookings[0]); reload();
    } catch (err) { setMsg((err as Error).message); }
  }
  async function cancel(b: Booking) {
    if (!confirm(`${shortDate(b.date)} ${b.room} 신청을 취소할까요?`)) return;
    try { await api(`/api/bookings/${b.code}/cancel`, { method: "POST" }); setFound(null); reload(); load(); } catch (err) { setMsg((err as Error).message); }
  }

  return (
    <main className="max-w-3xl mx-auto px-4 py-6">
      <h1 className="text-3xl font-extrabold flex items-center gap-3"><span className="hero-ico"><ListChecks size={24} aria-hidden /></span><span>신청 <span className="text-accent">현황</span></span></h1>

      <button className="chip mt-4 gap-2" aria-pressed={onlyMine} onClick={() => setOnlyMine(v => !v)}><UserRound size={18} aria-hidden /> 내 신청 내역 보기{onlyMine && mine ? <span className="opacity-70">· {mine.filter(b => b.status !== "cancelled").length}건</span> : null}</button>

      <form onSubmit={find} className="card p-4 mt-4">
        <label className="label" htmlFor="code">비공개 신청 찾기</label>
        <p className="text-sm text-sub -mt-1 mb-2">비공개로 신청했다면 신청할 때 받은 번호로 찾을 수 있어요. 공개 신청은 아래 목록에서 팀명으로 검색하세요.</p>
        <div className="flex gap-2"><input id="code" className="input uppercase tracking-widest" value={code} onChange={e => setCode(e.target.value)} placeholder="예: QJG3RD" maxLength={6} autoComplete="off" /><button className="btn shrink-0">찾기</button></div>
        {msg && <p className="err font-semibold" role="status">{msg}</p>}
        {found && <div className="mt-3"><Card b={found} m={found} fresh={false} today={today} cancel={cancel} onOpen={(x, y) => setView({ b: x, m: y })} /></div>}
      </form>

      <div className="flex gap-2 mt-6" role="tablist" aria-label="기간">
        {([["upcoming", "오늘 · 다가오는 신청"], ["past", "지난 신청"]] as const).map(([v, l]) => <button key={v} role="tab" aria-selected={when === v} className="chip flex-1" onClick={() => setWhen(v)}>{l}</button>)}
      </div>

      <div className="relative mt-3">
        <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sub" aria-hidden />
        <label htmlFor="q" className="sr-only">팀명 또는 대표 학생 검색</label>
        <input id="q" className="input !pl-10" value={q} onChange={e => setQ(e.target.value)} placeholder="팀명 또는 대표 학생으로 검색" />
      </div>

      <div className="hscroll mt-3" role="group" aria-label="날짜별 보기">
        <button className="chip !min-h-[52px]" aria-pressed={day === ""} onClick={() => setDay("")}>전체</button>
        {dayChips.map(d => (
          <button key={d} className="chip !min-h-[52px] flex-col !gap-0 !px-3 !leading-tight" aria-pressed={day === d} onClick={() => setDay(d)}>
            <span className={`text-xs ${day === d ? "text-accent" : [0, 6].includes(weekdayOf(d)) ? "text-no" : "text-sub"}`}>{d === today ? "오늘" : weekdayName[weekdayOf(d)]}</span>
            <span>{+d.slice(5, 7)}/{+d.slice(8, 10)}</span>
          </button>
        ))}
        {when === "past" && dayChips.length === 0 && <span className="text-sub text-sm py-3">지난 신청이 아직 없어요.</span>}
      </div>

      <div className="grid grid-cols-3 gap-2 mt-2" role="tablist" aria-label="상태">
        {TABS.map(s => <button key={s} role="tab" aria-selected={tab === s} onClick={() => setTab(s)} className="chip !min-h-[50px]">{statusLabel[s]}&nbsp;<span className="opacity-80">{count(s)}</span></button>)}
      </div>

      <div className="mt-5 grid gap-5">
        {all === null && <p className="text-sub">불러오는 중…</p>}
        {all && groups.length === 0 && (
          <div className="card flat p-8 text-center"><p className="font-bold">{term || day ? "조건에 맞는 신청이 없어요" : `${statusLabel[tab]} 신청이 없어요`}</p>{!term && !day && when === "upcoming" && <Link to="/" className="btn mt-4">과학실 신청하기</Link>}</div>
        )}
        {groups.map(([d, items]) => (
          <section key={d} aria-label={shortDate(d)}>
            <h2 className="font-extrabold text-lg mb-2 flex items-center gap-2"><span>{shortDate(d)}</span>{d === today && <span className="text-sm text-accent font-bold">오늘</span>}</h2>
            <div className="grid gap-3">{items.map(b => <Card key={b.id} b={b} m={own.get(b.id)} fresh={fresh.has(b.id)} today={today} cancel={cancel} onOpen={(x, y) => setView({ b: x, m: y })} />)}</div>
          </section>
        ))}
      </div>
    {view && <FormView b={view.b} m={view.m} onClose={() => setView(null)} />}
    </main>
  );
}

function FormView({ b, m, onClose }: { b: Pub; m?: Booking; onClose: () => void }) {
  useEffect(() => { const f = (e: KeyboardEvent) => e.key === "Escape" && onClose(); addEventListener("keydown", f); return () => removeEventListener("keydown", f); }, [onClose]);
  const x = m ?? b, hidden = !b.is_public && !m;
  const rows: [string, string][] = hidden
    ? [["호실", x.room], ["날짜", shortDate(x.date)], ["시간", x.slots.join(", ")]]
    : [["팀명", x.team], ["대표 학생", x.student], ["담당 선생님", x.teacher], ["호실", x.room], ["날짜", shortDate(x.date)], ["시간", x.slots.join(", ")], ["공개 여부", x.is_public ? "공개" : "비공개"]];
  return (
    <div className="fixed inset-0 z-40 flex items-end sm:items-center justify-center p-4 bg-black/40 modal-bg" onClick={onClose}>
      <div className="card w-full max-w-md p-5 modal-card" role="dialog" aria-modal="true" aria-label="신청 양식" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-extrabold text-xl">신청 양식</h2>
          <span className={`badge ${x.status}`}>{statusText(x)}</span>
        </div>
        <dl className="mt-4 divide-y divide-line">
          {rows.map(([k, v]) => <div key={k} className="grid grid-cols-[6.5rem_1fr] py-2.5"><dt className="text-sub font-semibold">{k}</dt><dd className="font-bold">{v}</dd></div>)}
        </dl>
        {hidden && <p className="mt-3 text-sm text-sub flex items-center gap-1.5"><Lock size={15} aria-hidden /> 비공개 신청이라 신청자 정보는 본인과 선생님만 볼 수 있어요.</p>}
        {m?.reply && <div className="mt-4 rounded-xl bg-accent-soft px-3 py-2.5"><div className="text-sm font-extrabold">선생님 메시지</div><p className="whitespace-pre-wrap">{m.reply}</p></div>}
        <button className="btn ghost w-full mt-5" onClick={onClose} autoFocus>닫기</button>
      </div>
    </div>
  );
}
