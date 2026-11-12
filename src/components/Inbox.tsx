// 목록 + 상세(conduit RequestCard 목록 + RequestDetail). 넓은 화면은 나란히, 좁은 화면은 고른 카드 바로 아래에
// 서류를 펼친다. 서류는 DOM 에 한 번만 그린다(테스트가 글자로 찾는다).
import { Calendar, User } from "lucide-react";
import { type ReactNode, useState } from "react";
import { kindOf } from "../content";
import { useWide } from "../lib/wide";
import { KindMark, type Req, StatusBadge, summary, waitingAt, when } from "./Doc";

const PAGE = 30;

export default function Inbox({ rows, selected, onSelect, detail, empty, who, label = "신청 목록" }: {
  rows: Req[]; selected: string | null; onSelect: (code: string) => void; detail: ReactNode; empty: ReactNode; who?: boolean; label?: string;
}) {
  const wide = useWide();
  // 수백 건이 쌓여도 목록이 끝없이 길어지지 않게 30건씩 보여 준다
  const [limit, setLimit] = useState(PAGE);
  if (!rows.length) return <div className="card">{empty}</div>;
  const shown = rows.slice(0, Math.max(limit, rows.findIndex(r => r.code === selected) + 1));
  const rest = rows.length - shown.length;
  const list = (
    <ul className="space-y-2" aria-label={label}>
      {shown.map((r, i) => {
        const on = r.code === selected;
        const k = kindOf(r.kind);
        return (
          <li key={r.code} className="fade-up" style={{ animationDelay: `${Math.min(i, 8) * 40}ms` }}>
            <button onClick={() => onSelect(r.code)} aria-expanded={!wide ? on : undefined} aria-current={on ? "true" : undefined}
              className={`card card-i block w-full p-4 text-left ${on ? "!border-accent/70 bg-accent/[.04]" : ""}`}>
              <span className="flex items-center justify-between gap-2">
                <span className="kind-tag"><KindMark kind={r.kind} size={12} />{k?.name}</span>
                <StatusBadge status={r.status} station={waitingAt(r)} />
              </span>
              <span className="mt-2.5 block truncate text-[15px] font-medium">{summary(r)}</span>
              <span className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-0.5 text-[12px] text-ink-3">
                {who && <span className="inline-flex items-center gap-1"><User size={12} aria-hidden />{r.requester} · {r.department}</span>}
                <span className="inline-flex items-center gap-1"><Calendar size={12} aria-hidden />{when(r.created_at)}</span>
              </span>
            </button>
            {!wide && on && <div className="rise mt-2">{detail}</div>}
          </li>
        );
      })}
      {rest > 0 && (
        <li><button className="btn btn-line w-full" onClick={() => setLimit(n => n + PAGE)}>{Math.min(rest, PAGE)}건 더 보기 <span className="tnum text-ink-3">· 남은 {rest}건</span></button></li>
      )}
    </ul>
  );
  if (!wide) return list;
  return (
    <div className="grid grid-cols-[minmax(300px,380px)_minmax(0,1fr)] items-start gap-6">
      <div className="sticky top-20 max-h-[calc(100dvh-100px)] overflow-y-auto pr-1">{list}</div>
      <div key={selected} className="rise min-w-0 max-w-[820px]">{detail}</div>
    </div>
  );
}
