import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Download, Share, SquarePlus, X } from "lucide-react";

type Prompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

const standalone = () => matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
const apple = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

let saved: Prompt | null = null;
addEventListener("beforeinstallprompt", e => { e.preventDefault(); saved = e as Prompt; });

export default function InstallButton({ className = "" }: { className?: string }) {
  const [prompt, setPrompt] = useState<Prompt | null>(saved), [help, setHelp] = useState(false), [done, setDone] = useState(standalone());
  useEffect(() => {
    const on = (e: Event) => { e.preventDefault(); saved = e as Prompt; setPrompt(saved); };
    const ok = () => { setDone(true); setHelp(false); };
    addEventListener("beforeinstallprompt", on); addEventListener("appinstalled", ok);
    return () => { removeEventListener("beforeinstallprompt", on); removeEventListener("appinstalled", ok); };
  }, []);
  if (done) return null;

  const framed = window.top !== window;
  async function click() {
    let p = prompt;
    // 막 열린 페이지는 브라우저가 설치 가능 신호를 주기까지 잠깐 걸린다
    for (let i = 0; !p && !framed && i < 12; i++) { await new Promise(r => setTimeout(r, 150)); p = saved; }
    if (p) { await p.prompt(); const r = await p.userChoice; if (r.outcome === "accepted") setDone(true); saved = null; setPrompt(null); }
    else setHelp(true);
  }

  return (
    <>
      <button onClick={click} className={`inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-3 min-h-[34px] text-[13px] font-bold text-accent cursor-pointer hover:bg-accent-soft transition-colors ${className}`}><Download size={15} aria-hidden /> 앱으로 설치</button>
      {help && createPortal(
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4 bg-black/40 modal-bg" onClick={() => setHelp(false)}>
          <div className="card w-full max-w-sm p-5 modal-card text-left" role="dialog" aria-modal="true" aria-label="앱으로 설치하는 방법" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between"><h2 className="font-extrabold text-lg">앱으로 설치하기</h2><button aria-label="닫기" className="p-1 cursor-pointer bg-transparent" onClick={() => setHelp(false)}><X size={20} /></button></div>
            {framed ? (
              <p className="mt-3 font-semibold">이 작은 창(미리보기) 안에서는 설치할 수 없어요. 배포된 사이트 주소를 크롬·엣지·삼성 인터넷에서 직접 열고 이 버튼을 눌러 주세요.</p>
            ) : apple() ? (
              <ol className="mt-3 grid gap-3 font-semibold">
                <li className="flex items-center gap-3"><span className="tile"><Share size={20} aria-hidden /></span> Safari 아래·위의 공유 버튼 누르기</li>
                <li className="flex items-center gap-3"><span className="tile"><SquarePlus size={20} aria-hidden /></span> 홈 화면에 추가 누르기</li>
              </ol>
            ) : (
              <ol className="mt-3 grid gap-3 font-semibold">
                <li className="flex items-center gap-3"><span className="tile"><Download size={20} aria-hidden /></span> 브라우저 메뉴(⋮)에서 「앱 설치」 또는 「홈 화면에 추가」 누르기</li>
                <li className="text-sm text-sub font-normal">컴퓨터는 주소창 오른쪽의 설치 아이콘을 눌러도 돼요. 이미 설치한 적이 있다면 앱 목록에서 지우고 다시 눌러 보세요.</li>
              </ol>
            )}
          </div>
        </div>,
        document.body
      )}
    </>
  );
}
