import { useState } from "react";
import { Download, RotateCcw } from "lucide-react";
import { ownerApi } from "../lib/admin";

export default function YearReset({ onDone }: { onDone: () => void }) {
  const [open, setOpen] = useState(false), [txt, setTxt] = useState(""), [busy, setBusy] = useState(false), [err, setErr] = useState("");

  async function backup() {
    setErr("");
    try {
      const { rows } = await ownerApi<{ rows: Record<string, unknown>[] }>("/api/admin/export");
      const head = ["신청한 때(UTC)", "날짜", "호실", "시간", "팀", "대표 학생", "담당 선생님", "상태", "처리한 선생님", "선생님 메시지", "공개"];
      const cell = (v: unknown) => { const t = String(v ?? ""); return `"${(/^[=+\-@]/.test(t) ? "'" + t : t).replace(/"/g, '""')}"`; };
      const body = [head, ...rows.map(r => [r.created_at, r.date, r.room, r.slots, r.team, r.student, r.teacher, r.status, r.decided_by, r.reply, r.is_public ? "공개" : "비공개"])].map(r => r.map(cell).join(",")).join("\r\n");
      const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(new Blob(["\ufeff" + body], { type: "text/csv;charset=utf-8" })), download: `과학실-신청-${new Date().toISOString().slice(0, 10)}.csv` });
      document.body.appendChild(a); a.click(); a.remove();
    } catch (e) { setErr((e as Error).message); }
  }
  async function reset() {
    setBusy(true); setErr("");
    try { await ownerApi("/api/admin/reset-year", { method: "POST", body: JSON.stringify({ confirm: txt }) }); setOpen(false); setTxt(""); onDone(); }
    catch (e) { setErr((e as Error).message); }
    setBusy(false);
  }

  return (
    <section className="border-t border-line pt-4 mt-4" aria-label="새 학년 시작">
      <h2 className="font-extrabold flex items-center gap-2"><RotateCcw size={18} className="text-accent" aria-hidden /> 기록 · 새 학년</h2>
      <p className="text-sm text-sub mt-1">학생 계정과 모든 신청 기록을 지우고 처음부터 다시 받아요. 먼저 기록을 내려받아 두세요.</p>
      <div className="flex gap-2 flex-wrap mt-3">
        <button className="btn ghost small" onClick={backup}><Download size={16} aria-hidden /> 신청 기록 내려받기(엑셀)</button>
        <button className="btn danger small" onClick={() => { setOpen(true); setErr(""); }}>새 학년 시작하기</button>
      </div>
      {err && !open && <p className="err font-semibold" role="alert">{err}</p>}
      {open && (
        <div className="fixed inset-0 z-40 flex items-end sm:items-center justify-center p-4 bg-black/40 modal-bg" onClick={() => setOpen(false)}>
          <div className="card w-full max-w-sm p-5 modal-card" role="dialog" aria-modal="true" aria-label="새 학년 시작 확인" onClick={e => e.stopPropagation()}>
            <h3 className="font-extrabold text-lg">정말 지울까요?</h3>
            <ul className="mt-2 text-sm list-disc pl-5 text-sub"><li>모든 학생 계정</li><li>모든 신청(수락·거절 기록 포함)</li><li>정해 둔 수용 팀 수</li><li>학생들의 알림 연결</li></ul>
            <p className="text-sm font-bold mt-2">지운 뒤에는 되돌릴 수 없어요.</p>
            <label className="label mt-3" htmlFor="rst">확인을 위해 「초기화」라고 적어 주세요</label>
            <input id="rst" className="input" value={txt} onChange={e => setTxt(e.target.value)} autoFocus />
            {err && <p className="err font-semibold" role="alert">{err}</p>}
            <div className="grid grid-cols-2 gap-2 mt-4">
              <button className="btn ghost" onClick={() => setOpen(false)}>취소</button>
              <button className="btn danger" disabled={busy || txt !== "초기화"} onClick={reset}>지우기</button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
