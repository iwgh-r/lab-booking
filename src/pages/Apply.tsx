import { useEffect, useMemo, useState } from "react";
import { useNavigate, useOutletContext } from "react-router";
import { type useMine } from "../lib/mine";
import { dropSession } from "../lib/student";
import { Check, Copy, FlaskConical, TriangleAlert } from "lucide-react";
import { OTHER, rooms, slotsFor, todayKST, weekdayName, weekdayOf, windowDates } from "../content";
import { api } from "../lib/api";
import { askPermission, pushDenied, pushSupported, register } from "../lib/push";

export default function Apply() {
  const { student: { user } } = useOutletContext<ReturnType<typeof useMine> & { student: ReturnType<typeof import("../lib/student").useStudent> }>();
  const dates = useMemo(() => windowDates(todayKST()), []);
  const [team, setTeam] = useState(""), [student, setStudent] = useState(user?.name ?? ""), [teacher, setTeacher] = useState("");
  const [room, setRoom] = useState(""), [other, setOther] = useState("");
  const [date, setDate] = useState(""), [slots, setSlots] = useState<string[]>([]);
  const [info, setInfo] = useState<{ taken: { room: string; slots: string[] }[]; limits: { room: string; slot: string; max: number }[]; defaultMax: number | null }>({ taken: [], limits: [], defaultMax: null });
  const [isPublic, setPublic] = useState(true), [copied, setCopied] = useState(false), [ack, setAck] = useState(false);
  const nav = useNavigate();
  const [notify, setNotify] = useState(pushSupported() && !pushDenied());
  const [error, setError] = useState(""), [busy, setBusy] = useState(false), [done, setDone] = useState("");

  useEffect(() => { if (user && !student) setStudent(user.name); }, [user]); // eslint-disable-line react-hooks/exhaustive-deps

  const allowed = date ? slotsFor(date) : [];
  const left = (r: string, s: string): number | null => { const m = info.limits.find(l => l.room === r && l.slot === s)?.max; return m === undefined ? null : m - info.taken.filter(t => t.room === r && t.slots.includes(s)).length; };
  const roomLeft = (r: string): number | null | undefined => {
    const v = slots.map(s => left(r, s));
    return v.some(x => x !== null) ? Math.max(0, Math.min(...v.filter((x): x is number => x !== null))) : null;
  };
  const roomFull = (r: string) => roomLeft(r) === 0;

  useEffect(() => {
    if (!date) return;
    let live = true;
    api<typeof info>(`/api/taken?date=${date}`).then(r => live && setInfo(r)).catch(() => live && setInfo({ taken: [], limits: [], defaultMax: null }));
    return () => { live = false; };
  }, [date]);
  useEffect(() => { setSlots(s => s.filter(x => allowed.includes(x))); }, [date]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (room && room !== OTHER && roomFull(room)) setRoom(""); }, [slots, info]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggle = (s: string) => setSlots(v => (v.includes(s) ? v.filter(x => x !== s) : [...v, s]));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!team.trim() || !student.trim() || !teacher.trim()) return setError("팀명, 대표 학생, 담당 선생님을 모두 적어 주세요.");
    if (!room) return setError("사용할 호실을 골라 주세요.");
    if (room === OTHER && !other.trim()) return setError("기타 호실을 적어 주세요. 예: 510호");
    if (!date) return setError("날짜를 골라 주세요.");
    if (!slots.length) return setError("사용할 시간을 하나 이상 골라 주세요.");
    setBusy(true);
    const allow = notify && (await askPermission());
    try {
      const r = await api<{ code: string }>("/api/bookings", { method: "POST", body: JSON.stringify({ team, student, teacher, room, roomOther: other, date, slots, isPublic }) });
      if (allow) register({ student: true }).catch(() => {});
      setDone(r.code);
    } catch (err) { if ((err as { status?: number }).status === 403) dropSession(); setError((err as Error).message); }
    setBusy(false);
  }

  async function copy() {
    try { await navigator.clipboard.writeText(done); } catch {
      const t = Object.assign(document.createElement("textarea"), { value: done });
      document.body.appendChild(t); t.select(); document.execCommand("copy"); t.remove();
    }
    setCopied(true);
  }

  if (done) return (
    <main className="max-w-xl mx-auto px-4 py-8">
      <div className="card p-6 text-center rise">
        <span className="inline-flex w-14 h-14 rounded-full bg-accent text-white items-center justify-center"><Check size={32} aria-hidden /></span>
        <h1 className="text-2xl font-extrabold mt-3">신청을 보냈어요</h1>
        <p className="text-sub mt-1">담당 선생님께 요청이 전달됐어요.</p>
        {isPublic ? (
          <p className="mt-5 text-sub">공개 신청이라 신청 번호는 따로 없어요. <b className="text-ink">신청 현황</b>에서 팀명이나 대표 학생 이름으로 찾아보세요.</p>
        ) : (
          <>
            <div className="mt-5 rounded-xl bg-accent-soft border border-accent/30 px-4 py-4">
              <div className="text-sm font-bold">비공개 신청 번호</div>
              <div className="text-4xl font-extrabold tracking-[.25em] my-1" aria-label={`신청 번호 ${done.split("").join(" ")}`}>{done}</div>
              <button className="btn small ghost mt-1" onClick={copy}>{copied ? <><Check size={16} aria-hidden /> 복사했어요</> : <><Copy size={16} aria-hidden /> 번호 복사</>}</button>
            </div>
            <div className="mt-4 flex gap-2 text-left bg-red-50 border border-no/40 rounded-xl p-3" role="note">
              <TriangleAlert className="text-no shrink-0 mt-0.5" size={20} aria-hidden />
              <p className="text-sm font-semibold">비공개 신청은 이 번호로만 찾을 수 있어요. 지금 복사하거나 적어 두세요. 다시 알려 드릴 수 없어요.</p>
            </div>
            <label className="flex items-center gap-2 justify-center mt-4 font-bold cursor-pointer"><input type="checkbox" className="w-5 h-5 accent-[#d4501a]" checked={ack} onChange={e => setAck(e.target.checked)} /> 신청 번호를 기억했어요</label>
          </>
        )}
        <button className="btn mt-4 w-full" disabled={!isPublic && !ack} onClick={() => nav("/mine")}>완료</button>
      </div>
    </main>
  );

  return (
    <main className="max-w-3xl mx-auto px-4 py-6">
      <h1 className="text-3xl font-extrabold flex items-center gap-3"><span className="hero-ico"><FlaskConical size={24} aria-hidden /></span><span>과학실 사용 <span className="text-accent">신청</span></span></h1>
      <p className="text-sub mt-1">작성해서 보내면 담당 선생님께 요청이 가요.</p>
      {!user ? null :
      <form onSubmit={submit} className="mt-5 grid gap-6" noValidate>
        <section className="card p-5 grid gap-4">
          <h2 className="font-extrabold text-lg"><span className="step">1</span>누가 신청하나요?</h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <div><label className="label" htmlFor="team">팀명 *</label><input id="team" className="input" value={team} onChange={e => setTeam(e.target.value)} placeholder="예: 화학반 A팀" maxLength={40} /></div>
            <div><label className="label" htmlFor="stu">대표 학생 *</label><input id="stu" className="input" value={student} onChange={e => setStudent(e.target.value)} placeholder="예: 김민지" maxLength={20} /></div>
          </div>
          <div><label className="label" htmlFor="tch">담당 선생님 *</label><input id="tch" className="input" value={teacher} onChange={e => setTeacher(e.target.value)} placeholder="예: 박선생님" maxLength={20} /></div>
        </section>

        <section className="card p-5">
          <h2 className="font-extrabold text-lg mb-3"><span className="step">2</span><span id="date-l">언제 쓰나요? *</span> <span className="font-normal text-sm text-sub">오늘부터 14일</span></h2>
          <div className="grid grid-cols-4 sm:grid-cols-7 gap-2" role="group" aria-labelledby="date-l">
            {dates.map((d, i) => {
              const wd = weekdayOf(d), weekend = wd === 0 || wd === 6;
              return (
                <button type="button" key={d} className="chip !rounded-xl !min-h-[58px] !px-1 flex-col !gap-0 !leading-tight" aria-pressed={date === d} onClick={() => setDate(d)}>
                  <span className={`text-xs ${date === d ? "text-accent" : weekend ? "text-no" : "text-sub"}`}>{i === 0 ? "오늘" : weekdayName[wd]}</span>
                  <span>{+d.slice(5, 7)}/{+d.slice(8, 10)}</span>
                </button>
              );
            })}
          </div>
        </section>

        {date && (
          <section className="card p-5 rise">
            <h2 className="font-extrabold text-lg mb-3"><span className="step">3</span><span id="slot-l">몇 교시를 쓰나요? *</span> <span className="font-normal text-sm text-sub">여러 개 가능</span></h2>
            {allowed.length === 0 ? (
              <p className="bg-accent-soft text-accent rounded-lg px-4 py-3 font-semibold">주말은 담당 선생님께 문의해 주세요.</p>
            ) : (
              <>
                <div className="flex gap-2 flex-wrap" role="group" aria-labelledby="slot-l">
                  {allowed.map(s => <button type="button" key={s} className="chip" aria-pressed={slots.includes(s)} onClick={() => toggle(s)}>{s}</button>)}
                </div>
              </>
            )}
          </section>
        )}

        {slots.length > 0 && (
        <section className="card p-5 rise">
          <h2 className="font-extrabold text-lg mb-3"><span className="step">4</span><span id="room-l">어느 호실을 쓰나요? *</span></h2>
          <div className="flex gap-2 flex-wrap" role="group" aria-labelledby="room-l">
            {rooms.map(r => {
              const n = r !== OTHER ? roomLeft(r) : undefined, full = n === 0;
              return (
                <div key={r} className="flex flex-col items-center gap-1.5">
                  <button type="button" className="chip" aria-pressed={room === r} aria-disabled={full} onClick={() => !full && setRoom(r)}>{r === OTHER ? "기타 (510호 등)" : r}</button>
                  {n === undefined ? null : n === null
                    ? <span className="text-xs font-semibold text-[#8a94a0]">제한 없음</span>
                    : <span className={`text-xs font-bold rounded-full px-2.5 py-0.5 ${n > 0 ? "bg-[#e8f0ff] text-[#2556c4]" : "bg-red-50 text-no"}`}>{n > 0 ? `수용 가능 ${n}팀` : "마감"}</span>}
                </div>
              );
            })}
          </div>
          {room === OTHER && (
            <div className="mt-3"><label className="label" htmlFor="other">호실을 적어 주세요 *</label><input id="other" className="input" value={other} onChange={e => setOther(e.target.value)} placeholder="예: 510호" maxLength={20} /></div>
          )}
        </section>
        )}


        <section className="card p-5">
          <h2 className="font-extrabold text-lg mb-1"><span className="step">5</span>신청을 다른 학생에게 보여 줄까요?</h2>
          <p className="text-sm text-sub mb-3">공개하면 신청 현황에서 팀명으로 검색돼요. 비공개는 호실·시간만 보이고, 신청 후 받는 신청 번호로만 찾을 수 있어요(번호는 비공개일 때만 드려요).</p>
          <div className="flex gap-2" role="group" aria-label="공개 여부">
            <button type="button" className="chip" aria-pressed={isPublic} onClick={() => setPublic(true)}>공개</button>
            <button type="button" className="chip" aria-pressed={!isPublic} onClick={() => setPublic(false)}>비공개</button>
          </div>
        </section>

        {pushSupported() && (
          <label className="card p-4 flex items-start gap-3 cursor-pointer">
            <input type="checkbox" className="w-5 h-5 mt-1 accent-[#d4501a]" checked={notify} onChange={e => setNotify(e.target.checked)} disabled={pushDenied()} />
            <span><b>선생님 답변을 알림으로 받기</b><br /><span className="text-sm text-sub">{pushDenied() ? "브라우저에서 알림이 막혀 있어요. 주소창 옆 설정에서 허용해 주세요." : "수락·거절되면 이 기기로 바로 알려 줘요. 신청하기를 누를 때 허용을 물어봐요."}</span></span>
          </label>
        )}

        {error && <p className="err font-semibold" role="alert">{error}</p>}
        <button className="btn !min-h-[56px] text-lg" disabled={busy || (!!date && allowed.length === 0)}>{busy ? "보내는 중…" : "신청하기"}</button>
      </form>}
    </main>
  );
}
