// conduit AppLayout + AppSidebar 를 옮겨 온 틀. 데스크톱: 왼쪽 검정 사이드바(로고·메뉴·내 정보) + 위 h-14 막대 +
// 점 격자 본문. 휴대폰: 위 막대 + 아래 탭. 결재함(/admin)은 같은 틀에 결재자 메뉴를 더해 쓴다.
import { CalendarClock, ClipboardCheck, FilePlus2, Inbox, Stamp } from "lucide-react";
import type { ReactNode } from "react";
import { NavLink } from "react-router";
import { content } from "../content";
import { me } from "../lib/me";
import { ThemeToggle } from "./ui";

const nav = [
  { to: "/", label: "신청함", icon: Inbox, end: true },
  { to: "/new", label: "새 신청", icon: FilePlus2, end: false },
  { to: "/rooms", label: "회의실", icon: CalendarClock, end: false },
];

function Brand() {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <span className="grid h-8 w-8 shrink-0 place-items-center bg-accent/10"><ClipboardCheck size={18} className="text-accent" aria-hidden /></span>
      <span className="min-w-0 leading-tight">
        <span className="block truncate text-[15px] font-semibold">{content.appName}</span>
        <span className="block truncate text-[12px] text-ink-3">{content.company}</span>
      </span>
    </div>
  );
}

const item = ({ isActive }: { isActive: boolean }) =>
  `flex h-10 items-center gap-3 border-b border-line px-5 text-[14px] ${isActive ? "bg-ground-2 font-medium text-accent" : "text-ink-2 hover:bg-ground-2 hover:text-ink"}`;

export default function Shell({ children, approver }: { children: ReactNode; approver?: boolean }) {
  const who = me.get();
  const initials = who.name.trim().slice(-2) || "나";
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[256px_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-line bg-ground lg:flex">
        <div className="flex h-14 items-center border-b border-line px-4"><Brand /></div>
        <nav aria-label="메뉴" className="pt-3">
          <div className="px-5 pb-2 text-[12px] font-medium text-ink-3">신청</div>
          {!approver && nav.map(n => (
            <NavLink key={n.to} to={n.to} end={n.end} className={item}>
              <n.icon size={16} aria-hidden />{n.label}
            </NavLink>
          ))}
          {approver && <>
            <a href="/" className={item({ isActive: false })}><Inbox size={16} aria-hidden />신청함으로</a>
            <div className="px-5 pt-5 pb-2 text-[12px] font-medium text-ink-3">결재자</div>
            <span className={item({ isActive: true })} aria-current="page"><Stamp size={16} aria-hidden />결재함</span>
          </>}
        </nav>
        <div className="mt-auto border-t border-line">
          {approver
            ? <p className="flex items-start gap-2 p-4 text-[12px] leading-5 text-ink-3"><Stamp size={14} className="mt-0.5 shrink-0" aria-hidden />이 화면은 결재자 링크로만 열려요. 링크를 다른 사람에게 넘기지 마세요.</p>
            : (
              <div className="flex items-center gap-3 p-4">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-accent/10 text-[12px] font-semibold text-accent">{initials}</span>
                <span className="min-w-0 flex-1 leading-tight">
                  <span className="block truncate text-[14px] font-medium">{who.name || "이름 미등록"}</span>
                  <span className="block truncate text-[12px] text-ink-3">{who.department || "첫 신청 때 이름과 부서를 적어요"}</span>
                </span>
              </div>
            )}
        </div>
      </aside>

      <div className="flex min-h-dvh min-w-0 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-line bg-ground/95 px-4 backdrop-blur md:px-6">
          <div className="min-w-0 lg:hidden"><Brand /></div>
          <div className="flex-1" />
          {approver && <span className="hidden items-center gap-1.5 border border-accent/30 bg-accent/10 px-2.5 py-1 text-[12px] font-medium text-accent sm:inline-flex"><span className="h-1.5 w-1.5 rounded-full bg-accent" />결재자</span>}
          <ThemeToggle />
        </header>
        <main className="bg-dots flex-1 px-4 pt-5 pb-28 md:px-6 md:pt-6 lg:pb-12">
          <div className="mx-auto w-full max-w-[1280px] space-y-6">{children}</div>
        </main>
      </div>

      {!approver && (
        <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-ground/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden" aria-label="탭">
          <div className="mx-auto flex max-w-2xl">
            {nav.map(n => (
              <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => `flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] font-medium ${isActive ? "text-accent" : "text-ink-3"}`}>
                <n.icon size={21} aria-hidden />{n.label}
              </NavLink>
            ))}
          </div>
        </nav>
      )}
    </div>
  );
}
