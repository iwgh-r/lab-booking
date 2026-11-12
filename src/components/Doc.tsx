// 신청 한 건을 conduit RequestDetail 모양으로 보여 준다: 종류·제목·상태 + 결재선(시그니처) + 항목 표 + 처리 기록.
import { Calendar, Check, CheckCircle2, Clock, FileText, Undo2, User, X, XCircle } from "lucide-react";
import type { ReactNode } from "react";
import { content, kindOf, lineOf } from "../content";
import { docNo, fieldText, statusLabel } from "../lib/me";
import { kindIcon } from "./icons";

export type Decision = { step: number; station: string; decision: "approved" | "rejected" | string; decided_by: string; comment: string | null; created_at: string };
export type Req = { id?: number; code: string; kind: string; requester: string; department: string; fields: Record<string, unknown>; status: string; decided_by: string | null; comment: string | null; decided_at?: string | null; created_at: string; decisions?: Decision[] };

/** D1 의 UTC "YYYY-MM-DD HH:MM:SS" → "10월 14일 (화) 오후 2:05" */
export const when = (utc?: string | null) => {
  if (!utc) return "";
  const d = new Date(utc.replace(" ", "T") + "Z");
  if (Number.isNaN(d.getTime())) return "";
  const day = d.toLocaleDateString("ko-KR", { month: "long", day: "numeric", timeZone: "Asia/Seoul" });
  const wd = d.toLocaleDateString("ko-KR", { weekday: "short", timeZone: "Asia/Seoul" });
  const t = d.toLocaleTimeString("ko-KR", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Seoul" });
  return `${day} (${wd}) ${t}`;
};
/** 짧은 시각(결재선 칸 아래): "11/8 오후 2:05" */
const whenShort = (utc?: string | null) => {
  if (!utc) return "";
  const d = new Date(utc.replace(" ", "T") + "Z");
  if (Number.isNaN(d.getTime())) return "";
  const p = Object.fromEntries(new Intl.DateTimeFormat("ko-KR", { month: "numeric", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Seoul" }).formatToParts(d).map(x => [x.type, x.value]));
  return `${p.month}/${p.day} ${p.dayPeriod ?? ""} ${p.hour}:${p.minute}`.replace(/\s+/g, " ").trim();
};

/** 목록 한 줄 요약: 첫 글자·선택 항목 값, 기간이 있으면 기간도 (금액은 서류에서 본다) */
export const summary = (r: Req) => {
  const k = kindOf(r.kind);
  const f = k?.fields.find(f => (f.type === "text" || f.type === "choice") && r.fields[f.id]);
  const range = k?.fields.find(f => f.type === "daterange" && Array.isArray(r.fields[f.id]));
  const head = f ? String(r.fields[f.id]) : k?.name ?? "";
  return range ? `${head} · ${fieldText(r.fields[range.id]).replace(/ · \d+일$/, "")}` : head;
};

/** 결재선에서 지금 기다리는 칸의 이름("팀장"), 끝났으면 null */
export const waitingAt = (r: Req) => {
  if (r.status !== "pending") return null;
  const line = lineOf(r.kind);
  const done = (r.decisions ?? []).filter(d => d.decision === "approved").length;
  return line[Math.min(done, line.length - 1)];
};

export function StatusBadge({ status, station }: { status: string; station?: string | null }) {
  return <span className="badge" data-s={status}>{status === "pending" && station ? `${station} 대기` : statusLabel[status] ?? "?"}</span>;
}

export function KindMark({ kind, size = 18 }: { kind: string; size?: number }) {
  const I = kindIcon(kindOf(kind)?.icon);
  return <I size={size} aria-hidden strokeWidth={1.9} />;
}

type StepState = "done" | "current" | "next" | "stopped";
type Step = { name: string; state: StepState; decision?: Decision; seal?: "received" | "approved" | "rejected" | "withdrawn"; by?: string; at?: string };

/** 결재선의 칸들을 계산한다. 첫 칸은 신청자(접수), 그다음이 content.kinds[].line */
export function lineSteps(r: Req): Step[] {
  const line = lineOf(r.kind);
  const decs = r.decisions ?? [];
  const approvedCount = decs.filter(d => d.decision === "approved").length;
  const rejected = decs.find(d => d.decision === "rejected");
  // created_at 이 없으면 아직 보내지 않은 서식(새 신청 미리보기): 신청 칸이 「쓰는 중」, 나머지는 차례 전
  if (!r.created_at) return [{ name: "신청", state: "current" }, ...line.map(name => ({ name, state: "next" as StepState }))];
  const steps: Step[] = [{ name: "신청", state: "done", seal: "received", by: r.requester, at: r.created_at }];
  line.forEach((name, i) => {
    const d = decs.find(x => x.step === i);
    if (d) steps.push({ name, state: "done", decision: d, seal: d.decision === "rejected" ? "rejected" : "approved", by: d.decided_by, at: d.created_at });
    else if (rejected || r.status === "rejected") steps.push({ name, state: "stopped" });
    else if (r.status === "withdrawn") steps.push({ name, state: "stopped", seal: i === approvedCount ? "withdrawn" : undefined });
    else if (r.status === "approved" && !d) steps.push({ name, state: "done", seal: "approved", by: r.decided_by ?? name, at: r.decided_at ?? undefined });
    else if (i === approvedCount) steps.push({ name, state: "current" });
    else steps.push({ name, state: "next" });
  });
  return steps;
}

/** 결재선 — 이 템플릿의 시그니처. landing 은 방금 도장이 찍힌 칸의 인덱스(신청 칸 = 0). */
export function ApprovalLine({ r, landing, compact }: { r: Req; landing?: number | null; compact?: boolean }) {
  const steps = lineSteps(r);
  return (
    <ol className="line" aria-label="결재선" style={{ gridTemplateColumns: `repeat(${steps.length - 1}, minmax(0, 1fr) minmax(14px, 0.35fr)) minmax(0, 1fr)` }}>
      {steps.map((s, i) => {
        const prevDone = i > 0 && steps[i - 1].state === "done";
        const filled = prevDone && (s.state === "done" || s.state === "current");
        return (
          <li key={i} className="contents">
            {i > 0 && <div className={`line-rail ${landing === i ? "is-landing" : ""}`} style={{ "--fill": filled ? 1 : 0 } as React.CSSProperties} aria-hidden />}
            <div className="line-step" data-state={s.state} data-decision={s.decision?.decision}>
              <span className="line-dot">{s.state === "done" ? (s.seal === "rejected" ? <X size={13} strokeWidth={2.6} aria-hidden /> : <Check size={13} strokeWidth={2.6} aria-hidden />) : <span className="text-[11px] font-semibold">{i}</span>}</span>
              <span className="line-name">{s.name}</span>
              <div className="line-box" aria-label={`${s.name}: ${s.state === "done" ? (s.seal === "received" ? "접수" : statusLabel[s.seal ?? ""] ?? "") : s.state === "current" ? "기다리는 중" : s.state === "stopped" ? "진행 안 함" : "차례 전"}`}>
                {s.seal ? <span className={`seal ${landing === i ? "is-landing" : ""}`} data-k={s.seal}>{s.seal === "received" ? "접수" : s.seal === "approved" ? "승인" : s.seal === "rejected" ? "반려" : "회수"}</span>
                  : s.state === "current" ? <span className="line-wait">{i === 0 ? "쓰는 중" : "기다리는 중"}</span>
                  : <span className="line-empty">{s.state === "stopped" ? "—" : "차례 전"}</span>}
              </div>
              {!compact && (s.by || s.at) && <span className="line-meta">{s.by && <strong>{s.by}</strong>}{s.at && whenShort(s.at)}</span>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/** conduit ActivityTimeline: 신청 → 칸마다 승인·반려(의견 포함) → 회수 또는 지금 기다리는 칸 */
export function Timeline({ r }: { r: Req }) {
  const items: { key: string; icon: ReactNode; tone: string; label: string; by?: string; at?: string; comment?: string | null }[] = [
    { key: "sent", icon: <FileText size={15} aria-hidden />, tone: "text-ink-3", label: "신청서를 냈어요", by: r.requester, at: r.created_at },
    ...(r.decisions ?? []).map(d => ({
      key: `d${d.step}`, icon: d.decision === "rejected" ? <XCircle size={15} aria-hidden /> : <CheckCircle2 size={15} aria-hidden />,
      tone: d.decision === "rejected" ? "text-danger" : "text-ok", label: `${d.station} ${d.decision === "rejected" ? "반려" : "승인"}`, by: d.decided_by, at: d.created_at, comment: d.comment,
    })),
  ];
  if (r.status === "withdrawn") items.push({ key: "w", icon: <Undo2 size={15} aria-hidden />, tone: "text-ink-3", label: "신청자가 회수했어요" });
  const station = waitingAt(r);
  if (station) items.push({ key: "wait", icon: <Clock size={15} aria-hidden />, tone: "text-warn", label: `${station} 결재를 기다리는 중` });
  return (
    <ol className="tl space-y-5" aria-label="처리 기록">
      {items.map(it => (
        <li key={it.key} className="flex gap-3.5">
          <span className={`tl-dot ${it.tone}`}>{it.icon}</span>
          <div className="min-w-0 flex-1 pt-1">
            <div className="text-[14px] font-medium">{it.label}</div>
            {(it.by || it.at) && <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[12px] text-ink-3">{it.by && <span>{it.by}</span>}{it.by && it.at && <span aria-hidden>·</span>}{it.at && <span>{when(it.at)}</span>}</div>}
            {it.comment && <p className="mt-2 border border-line bg-ground-2/50 px-3 py-2.5 text-[14px] leading-6">「{it.comment}」</p>}
          </div>
        </li>
      ))}
    </ol>
  );
}

export function Doc({ r, children, landing }: { r: Req; children?: ReactNode; landing?: number | null }) {
  const k = kindOf(r.kind);
  const rows = k?.fields.filter(f => r.fields[f.id] !== "" && r.fields[f.id] !== undefined) ?? [];
  const station = waitingAt(r);
  return (
    <article className="card overflow-hidden">
      <div className="flex items-start justify-between gap-3 border-b border-line px-4 pt-5 pb-4 md:px-6">
        <div className="min-w-0">
          <div className="eyebrow">{k?.docEn ?? content.appNameEn}</div>
          <h2 className="doc-title mt-1 text-[21px] md:text-[24px]">{k?.doc ?? k?.name}</h2>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[13px] text-ink-3">
            <span className="inline-flex items-center gap-1"><User size={13} aria-hidden />{r.requester} · {r.department}</span>
            <span className="inline-flex items-center gap-1"><Calendar size={13} aria-hidden />{when(r.created_at)}</span>
          </div>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1.5">
          <StatusBadge status={r.status} station={station} />
          <span className="mono text-[11px] text-ink-3" title={`조회 코드 ${r.code}`}>{docNo(r)}</span>
        </div>
      </div>
      <div className="border-b border-line bg-ground-2/30 px-4 py-4 md:px-6 md:py-5">
        <ApprovalLine r={r} landing={landing} />
      </div>
      <dl className="grid grid-cols-[88px_1fr] text-[14px] md:grid-cols-[120px_1fr]">
        {rows.map(f => (
          <div key={f.id} className="contents"><dt className="border-b border-line px-4 py-3 text-ink-3 md:px-6">{f.label}</dt><dd className="min-w-0 border-b border-line px-4 py-3 break-words whitespace-pre-wrap md:px-5">{fieldText(r.fields[f.id], f.unit)}</dd></div>
        ))}
      </dl>
      <div className="px-4 py-5 md:px-6">
        <h3 className="mb-4 text-[13px] font-medium text-ink-2">처리 기록</h3>
        <Timeline r={r} />
        {children}
      </div>
    </article>
  );
}
