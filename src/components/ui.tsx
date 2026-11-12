// conduit-approvals 의 공용 조각(PageHeader · MetricCard · EmptyState · 테마 전환)을 옮겨 온 것.
import { Moon, Sun, type LucideIcon } from "lucide-react";
import { useState, type ReactNode } from "react";

export function PageHeader({ title, description, action }: { title: ReactNode; description?: ReactNode; action?: ReactNode }) {
  return (
    <div className="fade-up flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="page-title">{title}</h1>
        {description && <div className="mt-1.5 text-[15px] text-ink-3">{description}</div>}
      </div>
      {action}
    </div>
  );
}

export function MetricCard({ label, value, note, tone, icon: Icon, delay = 0 }: { label: string; value: ReactNode; note?: ReactNode; tone?: "ok" | "warn" | "danger"; icon: LucideIcon; delay?: number }) {
  const color = tone === "ok" ? "text-ok" : tone === "warn" ? "text-warn" : tone === "danger" ? "text-danger" : "text-ink-3";
  return (
    <div className="metric fade-up" style={{ animationDelay: `${delay}ms` }}>
      <div className="mb-3 flex items-start justify-between"><span className="metric-label">{label}</span><Icon size={16} className="text-ink-3" aria-hidden /></div>
      <div className="metric-value">{value}</div>
      {note && <div className={`mt-1 truncate text-[13px] font-medium ${color}`}>{note}</div>}
    </div>
  );
}

export function EmptyState({ icon: Icon, title, children }: { icon: LucideIcon; title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-14 text-center">
      <div className="grid h-14 w-14 place-items-center rounded-full bg-ground-2"><Icon size={24} className="text-ink-3" aria-hidden /></div>
      <p className="mt-4 font-semibold">{title}</p>
      {children}
    </div>
  );
}

const readTheme = () => (document.documentElement.dataset.theme === "light" ? "light" : "dark");
export function ThemeToggle() {
  const [theme, setTheme] = useState(readTheme);
  const flip = () => {
    const next = theme === "dark" ? "light" : "dark";
    if (next === "light") document.documentElement.dataset.theme = "light"; else delete document.documentElement.dataset.theme;
    try { localStorage.setItem("theme", next); } catch { /* 저장 불가 */ }
    setTheme(next);
  };
  return (
    <button className="btn btn-ghost !min-h-9 !w-9 !p-0" onClick={flip} aria-label={theme === "dark" ? "밝은 화면으로 보기" : "어두운 화면으로 보기"} title={theme === "dark" ? "밝은 화면" : "어두운 화면"}>
      {theme === "dark" ? <Sun size={16} aria-hidden /> : <Moon size={16} aria-hidden />}
    </button>
  );
}
