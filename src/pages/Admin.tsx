// 결재자 화면: /admin#k=<ADMIN_TOKEN>. 결재선의 다음 칸으로 승인·반려(사유 필수), 처리 내역, CSV.
import { Check, CheckCircle2, Clock, Download, Inbox as InboxIcon, KeyRound, Stamp, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Doc, lineSteps, type Req, waitingAt } from "../components/Doc";
import Inbox from "../components/Inbox";
import Shell from "../components/Shell";
import { EmptyState, MetricCard, PageHeader } from "../components/ui";
import { content } from "../content";
import { downloadCsv, ownerApi, ownerToken } from "../lib/admin";
import { ApiError } from "../lib/api";

type Row = Req & { id: number };

export default function Admin() {
  const [rows, setRows] = useState<Row[]>([]);
  const [state, setState] = useState<"loading" | "locked" | "error" | "ok">("loading");
  const [tab, setTab] = useState<"pending" | "done">("pending");
  const [sel, setSel] = useState<string | null>(null);
  const [by, setBy] = useState(() => { try { return localStorage.getItem("approver") ?? ""; } catch { return ""; } });
  const [comments, setComments] = useState<Record<number, string>>({});
  const [err, setErr] = useState<Record<number, string>>({});
  const [busy, setBusy] = useState(false);
  const [landing, setLanding] = useState<{ code: string; step: number } | null>(null);
  const load = () => ownerApi<{ rows: Row[] }>("/api/admin/requests").then(d => { setRows(d.rows); setState("ok"); })
    .catch(e => setState(e instanceof ApiError && e.status === 404 ? "locked" : "error"));
  useEffect(() => { document.title = `결재함 — ${content.appName}`; if (!ownerToken()) setState("locked"); else load(); }, []);
  async function decide(r: Row, decision: "approved" | "rejected") {
    try { localStorage.setItem("approver", by); } catch { /* 저장 불가 */ }
    setBusy(true);
    setSel(r.code);
    try {
      const step = (r.decisions ?? []).filter(d => d.decision === "approved").length; // 화면이 보고 있는 칸
      const res = await ownerApi<{ step: number }>(`/api/admin/requests/${r.id}`, { method: "POST", body: JSON.stringify({ decision, comment: comments[r.id] ?? "", by, step }) });
      setErr(x => ({ ...x, [r.id]: "" }));
      setLanding({ code: r.code, step: res.step + 1 }); // 결재선의 칸 인덱스: 0 = 신청, 1 = line[0] …
      await load();
    }
    catch (e) { setErr(x => ({ ...x, [r.id]: e instanceof Error ? e.message : "처리하지 못했어요" })); }
    finally { setBusy(false); }
  }
  const pending = rows.filter(r => r.status === "pending");
  // 방금 처리한 건은 도장이 찍히는 걸 보도록 「대기」 목록에 남겨 둔다
  const list = tab === "pending" ? rows.filter(r => r.status === "pending" || r.code === sel) : rows.filter(r => r.status !== "pending");
  const cur = list.find(r => r.code === sel) ?? list[0];
  const next = pending.find(r => r.code !== cur?.code);
  const station = cur ? waitingAt(cur) : null;
  const justStamped = cur && landing?.code === cur.code ? lineSteps(cur)[landing.step] : null;

  const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
  const decidedToday = rows.flatMap(r => r.decisions ?? []).filter(d => new Date(Date.parse(d.created_at.replace(" ", "T") + "Z") + 9 * 3600e3).toISOString().slice(0, 10) === today).length;

  return (
    <Shell approver>
      <PageHeader title="결재함" description={`${content.company} ${content.appName} · 결재선의 다음 칸에 도장을 찍어요`}
        action={state === "ok" && (
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-2 text-[13px] text-ink-2">결재자 이름<input className="field !min-h-10 !w-32 !py-1 !text-[14px]" value={by} onChange={e => setBy(e.target.value)} placeholder="예: 박지훈" /></label>
            <button className="btn btn-line" onClick={() => downloadCsv("/api/admin/requests.csv", "신청.csv")}><Download size={15} aria-hidden />CSV 내려받기</button>
          </div>
        )} />
      {state === "loading" && <div className="card h-40 animate-pulse" aria-label="불러오는 중" />}
      {state === "locked" && <div className="card mx-auto max-w-md"><EmptyState icon={KeyRound} title="결재자만 열 수 있어요"><p className="mt-1 text-[14px] leading-6 text-ink-3">받은 결재자 링크로 다시 열어 주세요.</p></EmptyState></div>}
      {state === "error" && <p className="card p-6 text-center text-ink-2">결재함을 불러오지 못했어요. 잠시 뒤 새로고침해 주세요.</p>}
      {state === "ok" && (
        <>
          <div className="grid grid-cols-3 gap-3 lg:gap-4">
            <MetricCard label="기다리는 신청" value={pending.length} icon={Clock} tone={pending.length ? "warn" : undefined} delay={50} />
            <MetricCard label="오늘 찍은 도장" value={decidedToday} icon={Stamp} delay={100} />
            <MetricCard label="처리된 신청" value={rows.length - pending.length} icon={CheckCircle2} tone="ok" delay={150} />
          </div>
          <div className="flex gap-6 border-b border-line">
            <button className="tab" aria-pressed={tab === "pending"} onClick={() => { setTab("pending"); setSel(null); }}>대기 <span className="tnum ml-1 text-ink-3">{pending.length}</span></button>
            <button className="tab" aria-pressed={tab === "done"} onClick={() => { setTab("done"); setSel(null); }}>처리됨 <span className="tnum ml-1 text-ink-3">{rows.length - pending.length}</span></button>
          </div>
          <Inbox rows={list} who label="결재 대기 목록" selected={cur?.code ?? null} onSelect={setSel}
            empty={<EmptyState icon={InboxIcon} title={tab === "pending" ? "기다리는 신청이 없어요" : "아직 처리한 신청이 없어요"}><p className="mt-1 text-[14px] text-ink-3">{tab === "pending" ? "새 신청이 오면 여기에 쌓여요." : "승인하거나 반려한 신청이 여기에 남아요."}</p></EmptyState>}
            detail={cur && (
              <Doc r={cur} landing={landing?.code === cur.code ? landing.step : null}>
                {cur.status === "pending" ? (
                  <div className="mt-6 space-y-3 border-t border-line pt-5">
                    {justStamped && <p className="text-[14px] text-ink-2" role="status"><span className="font-semibold text-ink">{justStamped.name}</span> 칸에 도장을 찍었어요. 이제 <span className="font-semibold text-ink">{station}</span> 차례예요.</p>}
                    <label className="block"><span className="label mb-2">{station} 의견 <span className="text-ink-3">(반려할 때는 꼭 적어 주세요)</span></span>
                      <textarea className="field min-h-20 !text-[15px]" maxLength={300} aria-label={`${cur.requester} 신청 의견`} value={comments[cur.id] ?? ""} onChange={e => setComments(x => ({ ...x, [cur.id]: e.target.value }))} /></label>
                    {err[cur.id] && <p className="text-[14px] font-medium text-danger" role="alert">{err[cur.id]}</p>}
                    <div className="flex items-center justify-end gap-2">
                      <span className="mr-auto hidden text-[13px] text-ink-3 sm:inline">{station} 칸에 도장이 찍혀요</span>
                      <button className="btn btn-seal-line min-w-24" disabled={busy} onClick={() => decide(cur, "rejected")}><X size={15} aria-hidden />반려</button>
                      <button className="btn btn-accent min-w-28" disabled={busy} onClick={() => decide(cur, "approved")}><Check size={15} aria-hidden />{station} 승인</button>
                    </div>
                  </div>
                ) : tab === "pending" && (
                  <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4 text-[14px] text-ink-2">
                    <span role="status">{cur.status === "approved" ? "승인했어요." : "반려했어요."}</span>
                    {next ? <button className="btn btn-line" onClick={() => { setSel(next.code); setLanding(null); }}>다음 대기 건</button> : <span className="font-medium">대기 중인 신청을 모두 처리했어요</span>}
                  </div>
                )}
              </Doc>
            )} />
        </>
      )}
    </Shell>
  );
}
