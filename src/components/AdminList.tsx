import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { shortDate, slotOrder, statusText } from "../content";
import type { Booking } from "../lib/mine";

type Key = "order" | "team" | "student" | "teacher" | "time" | "status";
const COLS: [Key, string][] = [["order", "신청 순서"], ["team", "신청 팀"], ["student", "대표 학생"], ["teacher", "담당 선생님"], ["time", "시간"], ["status", "상태"]];
const stateRank: Record<string, number> = { pending: 0, approved: 1, rejected: 2 };
const timeKey = (b: Booking) => b.date + " " + b.room + " " + String(Math.min(...b.slots.map(s => slotOrder.indexOf(s)))).padStart(2, "0");

export default function AdminList({ list, onOpen }: { list: Booking[]; onOpen: (id: number) => void }) {
  const [key, setKey] = useState<Key>("order"), [asc, setAsc] = useState(true);
  const rows = useMemo(() => {
    const base = [...list].sort((a, b) => (a.created_at < b.created_at ? -1 : a.created_at > b.created_at ? 1 : a.id - b.id));
    const idx = new Map(base.map((b, i) => [b.id, i + 1]));
    const val = (b: Booking): string | number => key === "order" ? idx.get(b.id)! : key === "time" ? timeKey(b) : key === "status" ? stateRank[b.status] ?? 9 : b[key];
    const sorted = key === "order" ? base : [...base].sort((a, b) => { const x = val(a), y = val(b); return typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y), "ko"); });
    return (asc ? sorted : sorted.reverse()).map(b => ({ b, n: idx.get(b.id)! }));
  }, [list, key, asc]);

  return (
    <div className="card mt-3 overflow-auto max-h-[70vh]">
      <table className="w-full min-w-[720px] border-collapse text-[15px]">
        <thead className="sticky top-0 z-10">
          <tr>
            {COLS.map(([k, label]) => (
              <th key={k} scope="col" aria-sort={key === k ? (asc ? "ascending" : "descending") : "none"} className="p-0 bg-[#eef1f4] border border-line text-left">
                <button className={`w-full flex items-center justify-between gap-1 px-3 py-2.5 font-extrabold cursor-pointer bg-transparent hover:bg-[#e3e8ee] ${key === k ? "text-accent" : ""}`} onClick={() => { if (key === k) setAsc(a => !a); else { setKey(k); setAsc(true); } }}>
                  {label}{key === k ? (asc ? <ArrowUp size={15} aria-hidden /> : <ArrowDown size={15} aria-hidden />) : <ArrowUpDown size={14} className="text-[#aab2bd]" aria-hidden />}
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 && <tr><td colSpan={COLS.length} className="p-6 text-center text-sub border border-line">신청이 아직 없어요.</td></tr>}
          {rows.map(({ b, n }, i) => (
            <tr key={b.id} onClick={() => onOpen(b.id)} className={`cursor-pointer hover:bg-accent-soft ${i % 2 ? "bg-[#fafbfc]" : "bg-white"}`}>
              <td className="border border-line px-3 py-2 text-sub tabular-nums">{n}</td>
              <td className="border border-line px-3 py-2 font-bold">{b.team}</td>
              <td className="border border-line px-3 py-2">{b.student}</td>
              <td className="border border-line px-3 py-2">{b.teacher}</td>
              <td className="border border-line px-3 py-2 whitespace-nowrap">{shortDate(b.date)} · {b.room} · {b.slots.join(", ")}</td>
              <td className="border border-line px-3 py-2 whitespace-nowrap"><span className={`badge ${b.status}`}>{statusText(b)}</span></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
