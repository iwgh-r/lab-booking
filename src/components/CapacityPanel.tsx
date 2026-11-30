import { useCallback, useEffect, useState } from "react";
import { Users } from "lucide-react";
import { OTHER, rooms, slotsFor } from "../content";
import { ownerApi } from "../lib/admin";
import type { Booking } from "../lib/mine";

type Limit = { date: string; room: string; slot: string; max: number };

export default function CapacityPanel({ date, bookings }: { date: string; bookings: Booking[] }) {
  const fixed = rooms.filter(r => r !== OTHER);
  const [room, setRoom] = useState<string>(fixed[0]), [picked, setPicked] = useState<string[]>([]), [max, setMax] = useState("2");
  const [limits, setLimits] = useState<Limit[]>([]), [def, setDef] = useState<number | null>(null), [msg, setMsg] = useState(""), [busy, setBusy] = useState(false);
  const slots = date ? slotsFor(date) : [];

  const load = useCallback(() => ownerApi<{ defaultMax: number | null; limits: Limit[] }>("/api/admin/capacity").then(r => { setLimits(r.limits); setDef(r.defaultMax ?? null); }).catch(() => {}), []);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { setPicked([]); setMsg(""); }, [date, room]);

  const maxOf = (s: string): number | null => limits.find(l => l.date === date && l.room === room && l.slot === s)?.max ?? def;
  const usedOf = (s: string) => bookings.filter(b => b.status === "approved" && b.date === date && b.room === room && b.slots.includes(s)).length;
  const toggle = (s: string) => setPicked(v => (v.includes(s) ? v.filter(x => x !== s) : [...v, s]));

  async function save(clear = false) {
    setMsg("");
    if (!picked.length) return setMsg("시간을 하나 이상 골라 주세요.");
    setBusy(true);
    try { await ownerApi("/api/admin/capacity", { method: "POST", body: JSON.stringify({ date, room, slots: picked, max: clear ? null : Number(max) }) }); await load(); setMsg(clear ? `${picked.join(", ")}의 제한을 없앴어요.` : `${picked.join(", ")}을(를) ${max}팀으로 정했어요.`); setPicked([]); }
    catch (e) { setMsg((e as Error).message); }
    setBusy(false);
  }

  return (
    <section className="card p-4" aria-label="수용 팀 수 설정">
      <h2 className="font-extrabold flex items-center gap-2"><Users size={18} className="text-accent" aria-hidden /> 수용 팀 수</h2>
      <p className="text-sm text-sub mt-1">고른 날짜·호실·시간에 몇 팀까지 수락할지 정해요. 정하지 않은 시간은 제한이 없어요.</p>
      {slots.length === 0 ? <p className="text-sm text-sub mt-3">이 날은 신청을 받지 않아요.</p> : (
        <>
          <div className="flex gap-2 flex-wrap mt-3" role="group" aria-label="호실">
            {fixed.map(r => <button key={r} className="chip !min-h-[36px] text-sm" aria-pressed={room === r} onClick={() => setRoom(r)}>{r}</button>)}
          </div>
          <div className="flex gap-2 flex-wrap mt-2" role="group" aria-label="시간">
            {slots.map(s => (
              <button key={s} className="chip !min-h-[48px] !flex-col !gap-0 !leading-tight text-sm" aria-pressed={picked.includes(s)} onClick={() => toggle(s)}>
                <span>{s}</span><span className="text-[11px] font-bold text-[#2556c4]">{maxOf(s) === null ? `수락 ${usedOf(s)}팀 · 제한 없음` : `수락 ${usedOf(s)}/${maxOf(s)}팀`}</span>
              </button>
            ))}
          </div>
          <div className="flex items-end gap-2 mt-3">
            <div className="flex-1"><label className="label" htmlFor="cap">수용 팀 수</label><input id="cap" type="number" inputMode="numeric" min={1} max={20} className="input" value={max} onChange={e => setMax(e.target.value)} /></div>
            <button className="btn" disabled={busy} onClick={() => save()}>저장</button>
          </div>
          <button className="btn ghost small mt-2" disabled={busy} onClick={() => save(true)}>고른 시간 제한 없애기</button>
          {msg && <p className="text-sm font-semibold mt-2" role="status">{msg}</p>}
        </>
      )}
    </section>
  );
}
