import { NavLink, Outlet, ScrollRestoration, useLocation } from "react-router";
import { FlaskConical, BellRing } from "lucide-react";
import { appName } from "./content";
import { useMine } from "./lib/mine";
import InstallButton from "./components/InstallButton";
import LoginScreen from "./components/LoginScreen";
import { useStudent } from "./lib/student";

export default function App() {
  const student = useStudent();
  const mine = { ...useMine(student.user), student };
  const { pathname } = useLocation();
  const isAdmin = pathname.startsWith("/admin");
  const tab = ({ isActive }: { isActive: boolean }) =>
    `relative px-4 min-h-[48px] inline-flex items-center font-bold border-b-[3px] ${isActive ? "border-accent text-accent" : "border-transparent text-sub hover:text-ink"}`;
  if (!isAdmin && !student.user) return <LoginScreen login={student.login} />;
  return (
    <>
      {!isAdmin && (
        <header className="bg-white border-b border-line sticky top-0 z-20 slide-down">
          <div className="max-w-3xl mx-auto px-4 pt-4">
            <div className="flex items-center gap-3">
              <span className="w-10 h-10 rounded-xl bg-accent-soft text-accent inline-flex items-center justify-center"><FlaskConical size={22} aria-hidden /></span>
              <div><div className="text-xs font-extrabold text-accent tracking-[.18em]">SCIENCE LAB</div><div className="font-extrabold text-lg leading-tight">{appName}</div></div>
              <div className="ml-auto flex items-center gap-3"><InstallButton />{student.user && <div className="text-sm text-right"><b>{student.user.name}</b> <span className="text-sub">({student.user.sid})</span><br /><button className="text-sub underline underline-offset-2 cursor-pointer bg-transparent" onClick={student.logout}>로그아웃</button></div>}</div>
            </div>
            <nav className="flex gap-2 mt-2 -mb-px" aria-label="메뉴">
              <NavLink to="/" end className={tab}>신청하기</NavLink>
              <NavLink to="/mine" className={tab}>
                신청 현황
                {mine.unseen.length > 0 && <span className="ml-1.5 bg-no text-white rounded-full text-xs min-w-5 h-5 px-1.5 inline-flex items-center justify-center" aria-label={`새 답변 ${mine.unseen.length}건`}>{mine.unseen.length}</span>}
              </NavLink>
            </nav>
          </div>
        </header>
      )}
      {!isAdmin && mine.unseen.length > 0 && pathname !== "/mine" && (
        <NavLink to="/mine" className="block bg-accent-soft text-accent border-b border-line">
          <div className="max-w-3xl mx-auto px-4 py-3 flex items-center gap-2 font-semibold"><BellRing size={18} aria-hidden /> 선생님이 답변을 보냈어요 ({mine.unseen.length}건). 눌러서 확인하기</div>
        </NavLink>
      )}
      <div key={pathname} className="page-in"><Outlet context={mine} /></div>
      {!isAdmin && <footer className="max-w-3xl mx-auto px-4 pb-10 pt-4 text-center text-sm text-sub">선생님이세요? <NavLink to="/admin" className="font-bold text-accent underline underline-offset-4">신청 관리 화면으로 가기</NavLink></footer>}
      <ScrollRestoration />
    </>
  );
}
