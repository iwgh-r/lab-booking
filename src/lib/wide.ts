import { useEffect, useState } from "react";

/** 목록+상세를 나란히 놓을 만큼 넓은 화면인지. 상세를 DOM 에 한 번만 그리려고 CSS 대신 쓴다 */
export function useWide(query = "(min-width: 1024px)") {
  const [wide, setWide] = useState(() => typeof matchMedia !== "undefined" && matchMedia(query).matches);
  useEffect(() => {
    const m = matchMedia(query);
    const on = () => setWide(m.matches);
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, [query]);
  return wide;
}
