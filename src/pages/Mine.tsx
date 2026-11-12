// 신청함(홈) — conduit Dashboard + My Requests 를 한 화면에: 머리(제목·새 신청), 숫자 카드 4장, 신청 목록 + 서류.
// 이 기기에서 낸 신청이 없으면 견본 신청(content.sampleCodes)으로 작동하는 화면을 보여 준다.
// 20초마다 다시 읽어 결재자가 도장을 찍으면 결재선이 그 자리에서 움직인다.
import { CheckCircle2, Clock, FileText, Inbox as InboxIcon, Plus, Sparkles, XCircle } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { Doc, lineSteps, type Req } from "../components/Doc";
import Inbox from "../components/Inbox";
import Shell from "../components/Shell";
import { EmptyState, MetricCard, PageHeader } from "../components/ui";
import { content } from "../content";
import { api } from "../lib/api";
import { me } from "../lib/me";

const doneCount = (r: Req) => lineSteps(r).filter(s => s.state === "done").length;
/** "2026-11-08 05:00:00"(UTC) 부터 지금까지 → "26시간" / "3일" */
const age = (utc: string) => {
  const h = Math.max(0, Math.floor((Date.now() - Date.parse(utc.replace(" ", "T") + "Z")) / 3600e3));
  return h < 1 ? "1시간 안" : h < 48 ? `${h}시간` : `${Math.floor(h / 24)}일`;
};

export default function Mine() {
  const [sp] = useSearchParams();
  const [rows, setRows] = useState<Req[] | null>(null);
  const [sample, setSample] = useState(false);
  const [sel, setSel] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const [landing, setLanding] = useState<{ code: string; step: number } | null>(null);
  const prev = useRef<Map<string, number>>(new Map());

  const load = () => {
    const mine = me.codes();
    const codes = mine.length ? mine : content.sampleCodes;
    setSample(!mine.length);
    if (!codes.length) return setRows([]);
    api<{ rows: Req[] }>(`/api/requests?codes=${codes.join(",")}`).then(d => {
      // 지난 읽기보다 도장이 하나 늘어난 서류가 있으면 그 칸을 방금 찍힌 것으로 표시한다
      for (const r of d.rows) {
        const was = prev.current.get(r.code), now = doneCount(r);
        if (was !== undefined && now > was) { setLanding({ code: r.code, step: now - 1 }); setSel(r.code); }
        prev.current.set(r.code, now);
      }
      setRows(d.rows); setSel(s => s ?? d.rows[0]?.code ?? null);
    }).catch(() => setRows([]));
  };
  useEffect(() => {
    document.title = `신청함 — ${content.appName}`;
    load();
    const t = setInterval(() => { if (document.visibilityState === "visible") load(); }, 20_000);
    return () => clearInterval(t);
  }, []);
  const withdraw = async (code: string) => { await api(`/api/requests/${code}/withdraw`, { method: "POST" }).catch(() => {}); setAsking(false); load(); };
  const cur = rows?.find(r => r.code === sel);
  const list = rows ?? [];
  const pending = list.filter(r => r.status === "pending");
  const oldest = pending.reduce<Req | null>((a, r) => (!a || r.created_at < a.created_at ? r : a), null);
  const approved = list.filter(r => r.status === "approved").length;
  const rejected = list.filter(r => r.status === "rejected").length, withdrawn = list.filter(r => r.status === "withdrawn").length;
  const name = me.get().name;

  return (
    <Shell>
      <PageHeader title={sample || !name ? "신청함" : `${name}님의 신청함`}
        description={sample
          ? <span className="inline-flex items-start gap-1.5"><Sparkles size={15} className="mt-[3px] shrink-0 text-accent" aria-hidden /><span>견본 신청함이에요. 첫 신청을 보내면 내 신청만 보여요.</span></span>
          : "휴가·비품·출장 신청과 결재 진행 상황"}
        action={<Link to="/new" className="btn btn-accent shrink-0 self-start sm:self-auto"><Plus size={16} aria-hidden />새 신청</Link>} />

      {sp.get("sent") && <p className="rise flex items-center gap-2 border border-ok/30 bg-ok/15 px-4 py-3 text-[14px] font-medium text-ok" role="status"><CheckCircle2 size={18} className="shrink-0" aria-hidden />신청을 보냈어요. 결재자가 도장을 찍으면 결재선이 여기서 바로 움직여요.</p>}

      {rows && rows.length > 0 && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
          <MetricCard label="전체 신청" value={list.length} icon={FileText} note={sample ? "견본 신청" : "이 기기에서 낸 신청"} delay={50} />
          <MetricCard label="결재 대기" value={pending.length} icon={Clock} tone={pending.length ? "warn" : undefined} note={oldest ? `가장 오래된 건 ${age(oldest.created_at)}째` : "기다리는 신청 없음"} delay={100} />
          <MetricCard label="승인" value={approved} icon={CheckCircle2} tone="ok" note="결재선을 모두 지났어요" delay={150} />
          <MetricCard label="반려·회수" value={rejected + withdrawn} icon={XCircle} note={`반려 ${rejected} · 회수 ${withdrawn}`} delay={200} />
        </div>
      )}

      {rows === null ? <div className="card h-40 animate-pulse" aria-label="불러오는 중" /> : (
        <Inbox rows={rows} who={sample} selected={sel} onSelect={c => { setSel(c); setAsking(false); }}
          empty={<EmptyState icon={InboxIcon} title="이 기기에서 낸 신청이 없어요"><p className="mt-1 text-[14px] text-ink-3">휴가·비품·출장 신청을 보내면 결재선이 여기에 쌓여요.</p><Link to="/new" className="btn btn-accent mt-5"><Plus size={16} aria-hidden />첫 신청 쓰기</Link></EmptyState>}
          detail={cur && (
            <Doc r={cur} landing={landing?.code === cur.code ? landing.step : null}>
              {cur.status === "pending" && !sample && (
                <div className="mt-6 flex flex-wrap items-center justify-end gap-2 border-t border-line pt-4">
                  {asking ? <><span className="mr-auto text-[14px] text-ink-2">회수하면 결재함에서 빠져요.</span><button className="btn btn-line" onClick={() => setAsking(false)}>그대로 두기</button><button className="btn btn-seal" onClick={() => withdraw(cur.code)}>회수하기</button></>
                    : <button className="btn btn-line" onClick={() => setAsking(true)}>신청 회수</button>}
                </div>
              )}
              {sample && <p className="mt-6 border-t border-line pt-4 text-[13px] text-ink-3">견본 서류라 회수할 수 없어요. 새 신청을 보내면 내 서류가 여기 놓여요.</p>}
            </Doc>
          )} />
      )}
    </Shell>
  );
}
