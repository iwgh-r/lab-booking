import { useState } from "react";
import { Link } from "react-router";
import { ArrowRight, Check, FlaskConical, GraduationCap, Hash, UserRound } from "lucide-react";
import InstallButton from "./InstallButton";
import { appName } from "../content";

export default function LoginScreen({ login }: { login: (v: { sid: string; name: string }) => Promise<void> }) {
  const [sid, setSid] = useState(""), [name, setName] = useState("");
  const [error, setError] = useState(""), [busy, setBusy] = useState(false), [ok, setOk] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!/^\d{4}$/.test(sid)) return setError("학번 4자리를 숫자로 적어 주세요.");
    if (!name.trim()) return setError("이름을 적어 주세요.");
    setBusy(true);
    try { setOk(true); await login({ sid, name }); } catch (err) { setOk(false); setError((err as Error).message); setBusy(false); }
  }

  return (
    <main className="login-bg min-h-screen flex items-center justify-center px-5 overflow-hidden relative">
      <i className="orb o1" aria-hidden /><i className="orb o2" aria-hidden /><i className="orb o3" aria-hidden />
      <i className="bubble b1" aria-hidden /><i className="bubble b2" aria-hidden /><i className="bubble b3" aria-hidden /><i className="bubble b4" aria-hidden />
      <div className="absolute top-4 right-4 z-10 fade-up" style={{ animationDelay: "1s" }}><InstallButton /></div>
      <div className={`w-full max-w-sm relative ${ok ? "login-out" : ""}`}>
        <div className="text-center">
          <span className="logo-pop relative inline-flex w-20 h-20 rounded-3xl bg-accent text-white items-center justify-center shadow-lg">
            <span className="ring-pulse" aria-hidden />
            {ok ? <Check size={40} aria-hidden /> : <FlaskConical size={40} className="flask" aria-hidden />}
          </span>
          <h1 className="fade-up mt-5 text-3xl font-extrabold" style={{ animationDelay: ".25s" }}>{appName}</h1>
          <div className="fade-up mx-auto mt-3 h-1 w-12 rounded-full bg-accent line-grow" style={{ animationDelay: ".4s" }} aria-hidden />
        </div>

        <form onSubmit={submit} className="mt-8 grid grid-cols-[minmax(0,1fr)] gap-3" noValidate>
          <label className="field fade-up" style={{ animationDelay: ".5s" }}>
            <Hash size={20} className="text-accent shrink-0" aria-hidden />
            <span className="sr-only">학번 4자리</span>
            <input className="field-in" inputMode="numeric" maxLength={4} value={sid} onChange={e => setSid(e.target.value.replace(/\D/g, ""))} placeholder="학번 4자리" autoComplete="off" />
          </label>
          <label className="field fade-up" style={{ animationDelay: ".62s" }}>
            <UserRound size={20} className="text-accent shrink-0" aria-hidden />
            <span className="sr-only">이름</span>
            <input className="field-in" value={name} onChange={e => setName(e.target.value)} placeholder="이름" autoComplete="off" />
          </label>
          {error && <p className="err font-semibold text-center shake" role="alert">{error}</p>}
          <button className="btn go fade-up !min-h-[56px] text-lg mt-2" style={{ animationDelay: ".75s" }} disabled={busy}>로그인 <ArrowRight size={20} aria-hidden /></button>
        </form>

        <p className="fade-up mt-8 text-center text-sm text-sub" style={{ animationDelay: ".9s" }}>
          <Link to="/admin" className="inline-flex items-center gap-1.5 font-bold text-accent hover:underline underline-offset-4"><GraduationCap size={18} aria-hidden /> 선생님이신가요?</Link>
        </p>
      </div>
    </main>
  );
}
