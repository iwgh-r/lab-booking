// 새 신청(conduit RequestTypeSelector + RequestForm): 왼쪽에 종류 카드, 오른쪽에 서식. 서식 머리에 이 종류의 결재선이 빈 칸으로 미리 보인다.
import { Check, Send } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router";
import { ApprovalLine, KindMark } from "../components/Doc";
import Shell from "../components/Shell";
import { PageHeader } from "../components/ui";
import { content, type Field } from "../content";
import { api, isDemo } from "../lib/api";
import { me, today } from "../lib/me";

const Req = ({ on }: { on?: boolean }) => (on ? <span className="req"> *</span> : null);

/** 항목 한 줄(conduit DynamicFormField): 위에 이름, 아래 입력 */
function Row({ id, label, children }: { id?: string; label: React.ReactNode; children: React.ReactNode; top?: boolean }) {
  return (
    <div className="min-w-0 space-y-2">
      {id ? <label htmlFor={id} className="label">{label}</label> : <span className="label">{label}</span>}
      {children}
    </div>
  );
}

function Input({ f, v, set }: { f: Field; v: unknown; set: (x: unknown) => void }) {
  const id = `f-${f.id}`;
  const label = <>{f.label}<Req on={f.required} />{f.unit && <span className="text-ink-3"> ({f.unit})</span>}</>;
  if (f.type === "choice") return (
    <Row label={label}><fieldset><legend className="sr-only">{f.label}{f.required && " *"}</legend>
      <div className="flex flex-wrap gap-1.5">{f.options!.map(o => <button type="button" key={o} className="opt" aria-pressed={v === o} onClick={() => set(o)}>{o}</button>)}</div></fieldset></Row>
  );
  if (f.type === "daterange") {
    const [a, b] = (Array.isArray(v) ? v : [today(), today()]) as string[];
    const days = Math.round((Date.parse(b) - Date.parse(a)) / 864e5) + 1;
    return (
      <Row label={label}>
        <div className="flex flex-wrap items-center gap-2">
          <input type="date" aria-label={`${f.label} 시작`} className="field !w-auto min-w-0 flex-1 sm:flex-none" value={a} onChange={e => set([e.target.value, b < e.target.value ? e.target.value : b])} />
          <span className="text-ink-3">~</span>
          <input type="date" aria-label={`${f.label} 끝`} className="field !w-auto min-w-0 flex-1 sm:flex-none" value={b} min={a} onChange={e => set([a, e.target.value])} />
          {days > 0 && <span className="text-[13px] font-medium text-accent">{days}일</span>}
        </div>
      </Row>
    );
  }
  if (f.type === "long") return <Row id={id} label={label} top><textarea id={id} className="field min-h-28 resize-y" maxLength={1000} value={String(v ?? "")} onChange={e => set(e.target.value)} /></Row>;
  return (
    <Row id={id} label={label}>
      <input id={id} className={`field ${f.type === "number" ? "tnum sm:max-w-60 text-right" : ""}`} type={f.type === "date" ? "date" : "text"} inputMode={f.type === "number" ? "numeric" : undefined} placeholder={f.placeholder} value={String(v ?? "")}
        onChange={e => set(f.type === "number" ? e.target.value.replace(/[^\d]/g, "").replace(/\B(?=(\d{3})+(?!\d))/g, ",") : e.target.value)} />
    </Row>
  );
}

export default function NewRequest() {
  const nav = useNavigate();
  const [kind, setKind] = useState(content.kinds[0].id);
  const [who, setWho] = useState(me.get());
  const [vals, setVals] = useState<Record<string, unknown>>({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const k = content.kinds.find(x => x.id === kind)!;
  const required = [
    { label: "신청자 이름", complete: !!who.name.trim() },
    { label: "부서", complete: !!who.department },
    ...k.fields.filter(f => f.required).map(f => ({ label: f.label, complete: f.type === "daterange" ? (Array.isArray(vals[f.id]) ? (vals[f.id] as string[]).every(Boolean) : true) : !!String(vals[f.id] ?? "").trim() })),
  ];
  const completed = required.filter(f => f.complete).length;
  // 서식 머리의 결재선 미리보기: 아직 보내지 않은 서류라 신청 칸만 (이름이 있으면) 채워진 모습
  const preview = { code: "", kind, requester: who.name.trim(), department: who.department, fields: {}, status: "pending", decided_by: null, comment: null, created_at: "", decisions: [] };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!who.name.trim() || !who.department) return setError("이름과 부서를 알려 주세요");
    const missing = required.find(f => !f.complete);
    if (missing) return setError(`${missing.label} 항목을 입력해 주세요`);
    const fields = Object.fromEntries(k.fields.map(f => [f.id, f.type === "daterange" ? (vals[f.id] ?? [today(), today()]) : vals[f.id]]));
    setBusy(true);
    try {
      const r = await api<{ code: string }>("/api/requests", { method: "POST", body: JSON.stringify({ kind, requester: who.name.trim(), department: who.department, fields }) });
      me.set(who); me.addCode(r.code); nav("/?sent=1");
    } catch (err) { setError(isDemo(err) ? "서버 없는 미리보기에서는 저장되지 않아요" : err instanceof Error ? err.message : "보내지 못했어요"); }
    finally { setBusy(false); }
  }

  return (
    <Shell>
      <PageHeader title="새 신청" description={<>결재선은 종류마다 달라요 · {k.name}: <span className="font-medium text-ink">{["신청", ...k.line].join(" → ")}</span></>} />
      <div className="grid items-start gap-5 lg:grid-cols-[280px_minmax(0,1fr)] lg:gap-6">
        <div className="fade-up" style={{ animationDelay: "60ms" }}>
          <div className="grid grid-cols-3 gap-2 lg:grid-cols-1" role="group" aria-label="신청 종류">
            {content.kinds.map(x => {
              const on = kind === x.id;
              return (
                <button key={x.id} aria-pressed={on} onClick={() => { setKind(x.id); setVals({}); setError(""); }}
                  className={`card card-i flex min-w-0 flex-col items-center gap-1.5 px-2 py-3 text-center lg:flex-row lg:items-start lg:gap-3 lg:p-4 lg:text-left ${on ? "!border-accent/70 bg-accent/[.05]" : ""}`}>
                  <span className={`grid h-8 w-8 shrink-0 place-items-center ${on ? "bg-accent text-on-accent" : "bg-ground-2 text-ink-2"}`}><KindMark kind={x.id} size={16} /></span>
                  <span className="min-w-0 lg:flex-1">
                    <span className="block truncate text-[14px] font-medium lg:text-[15px]">{x.name}</span>
                    <span className="hidden text-[13px] text-ink-3 lg:block">{x.hint}</span>
                    <span className="mt-2 hidden text-[12px] text-ink-3 lg:block">결재 · {x.line.join(" → ")}</span>
                  </span>
                </button>
              );
            })}
          </div>
          <aside className="card mt-4 hidden p-4 text-[13px] lg:block" aria-label="필수 항목 작성 상태">
            <div className="flex justify-between text-ink-2"><h3 className="font-medium">제출 전 확인</h3><span className="tnum">{completed}/{required.length}</span></div>
            <div className="my-3 h-1 overflow-hidden bg-ground-2" role="progressbar" aria-valuemin={0} aria-valuemax={required.length} aria-valuenow={completed} aria-label="필수 항목 작성 진행률"><div className="h-full bg-accent transition-[width] duration-300" style={{ width: `${(completed / required.length) * 100}%` }} /></div>
            <ul>{required.map(f => <li key={f.label} className={`flex items-center gap-2 py-1 ${f.complete ? "text-ink" : "text-ink-3"}`}><span className={`grid h-4 w-4 place-items-center border ${f.complete ? "border-accent bg-accent text-on-accent" : "border-line-strong"}`}>{f.complete && <Check size={11} strokeWidth={3} />}</span>{f.label}</li>)}</ul>
            <p className="mt-4 leading-relaxed text-ink-3">보낸 신청은 신청함에서 결재선이 움직이는 걸 볼 수 있고, 결재가 끝나기 전에는 회수할 수 있어요.</p>
          </aside>
        </div>

        <form onSubmit={submit} className="card fade-up overflow-hidden" style={{ animationDelay: "120ms" }} noValidate>
          <div className="flex items-start justify-between gap-3 border-b border-line px-4 pt-5 pb-4 md:px-6">
            <div className="min-w-0"><div className="eyebrow">{k.docEn}</div><h2 className="doc-title mt-1 text-[21px] md:text-[24px]">{k.doc}</h2></div>
            <span className="badge shrink-0 bg-ground-2 text-ink-3">작성 중</span>
          </div>
          <div className="border-b border-line bg-ground-2/30 px-4 py-4 md:px-6"><ApprovalLine r={preview} compact /></div>
          <div className="space-y-5 px-4 py-5 md:px-6 md:py-6">
            <div className="grid gap-5 sm:grid-cols-2">
              <Row id="who-name" label={<>이름<Req on /></>}><input id="who-name" className="field" maxLength={20} autoComplete="name" placeholder="예: 김하늘" value={who.name} onChange={e => setWho({ ...who, name: e.target.value })} /></Row>
              <Row id="who-dept" label={<>부서<Req on /></>}><select id="who-dept" className="field" value={who.department} onChange={e => setWho({ ...who, department: e.target.value })}><option value="">고르기</option>{content.departments.map(d => <option key={d}>{d}</option>)}</select></Row>
            </div>
            {k.fields.map(f => <Input key={kind + f.id} f={f} v={vals[f.id]} set={x => setVals(s => ({ ...s, [f.id]: x }))} />)}
          </div>
          <div className="flex flex-col gap-3 border-t border-line px-4 py-4 md:flex-row md:items-center md:justify-between md:px-6">
            <p className="text-[13px] text-ink-3"><span className="req">*</span> 필수 항목 <span className="tnum ml-2" aria-live="polite">{completed}/{required.length} 작성</span><span className="mt-0.5 block">적은 내용은 신청자와 결재선에 있는 사람만 봐요.</span></p>
            {error && <p className="text-[14px] font-medium text-danger md:order-first md:mr-auto" role="alert">{error}</p>}
            <button className="btn btn-accent w-full md:w-auto" disabled={busy}><Send size={16} aria-hidden />{busy ? "보내는 중…" : `${k.name} 신청 보내기`}</button>
          </div>
        </form>
      </div>
    </Shell>
  );
}
