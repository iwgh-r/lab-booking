import { useState } from "react";
import { BellRing, Check, UserRound, X } from "lucide-react";
import { getTeacher, setTeacher } from "../lib/admin";
import { pushDenied, pushSupported } from "../lib/push";
import YearReset from "./YearReset";

type Props = { onClose: () => void; pushOn: boolean; pushMsg: string; enablePush: () => void; onReset: () => void; onRename: () => void };

export default function Settings({ onClose, pushOn, pushMsg, enablePush, onReset, onRename }: Props) {
  const [name, setName] = useState(getTeacher()), [saved, setSaved] = useState(false);
  return (
    <div className="fixed inset-0 z-30 bg-black/45 flex items-end sm:items-center justify-center p-0 sm:p-4" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label="설정" className="bg-white w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl p-5 max-h-[92vh] overflow-auto rise" onClick={e => e.stopPropagation()}>
        <div className="flex justify-between items-center"><h2 className="text-xl font-extrabold">설정</h2><button className="p-2 -m-2 cursor-pointer" onClick={onClose} aria-label="닫기"><X /></button></div>

        <section className="mt-4" aria-label="선생님 이름">
          <h3 className="font-extrabold flex items-center gap-2"><UserRound size={18} className="text-accent" aria-hidden /> 선생님 이름</h3>
          <p className="text-sm text-sub mt-1">수락·거절할 때 학생에게 이 이름이 보여요.</p>
          <div className="flex gap-2 mt-2">
            <input className="input" aria-label="선생님 성함" value={name} maxLength={12} onChange={e => { setName(e.target.value); setSaved(false); }} />
            <button className="btn" disabled={!name.trim()} onClick={() => { setTeacher(name.trim()); setSaved(true); onRename(); }}>{saved ? <><Check size={16} aria-hidden /> 저장됨</> : "저장"}</button>
          </div>
        </section>

        {pushSupported() && (
          <section className="mt-4 border-t border-line pt-4" aria-label="알림">
            <h3 className="font-extrabold flex items-center gap-2"><BellRing size={18} className="text-accent" aria-hidden /> 새 신청 알림</h3>
            <p className="text-sm text-sub mt-1">{pushOn ? "이 기기로 새 신청 알림을 받고 있어요." : "새 신청이 오면 이 기기로 바로 알려 드려요."}</p>
            <button className={`btn small mt-2 ${pushOn ? "ghost" : ""}`} onClick={enablePush} disabled={pushDenied()}>{pushOn ? "다시 연결" : "알림 켜기"}</button>
            {pushMsg && <p className="err font-semibold">{pushMsg}</p>}
          </section>
        )}

        <YearReset onDone={() => { onReset(); onClose(); }} />
      </div>
    </div>
  );
}
