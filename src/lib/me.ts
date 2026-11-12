// 이 기기의 사용자 정보와 내가 낸 신청·예약 번호. 플랫폼이 회사 전용 앱에 로그인 사용자를 넘겨주게 되면
// (BAZE 디스패처의 사용자 헤더) 이름·부서는 거기서 채운다.
const get = <T,>(k: string, d: T): T => { try { return JSON.parse(localStorage.getItem(k) ?? "null") ?? d; } catch { return d; } };
const set = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* 저장 불가 */ } };

export const me = {
  get: () => get<{ name: string; department: string }>("me", { name: "", department: "" }),
  set: (v: { name: string; department: string }) => set("me", v),
  codes: () => get<string[]>("my.requests", []),
  addCode: (code: string) => set("my.requests", [code, ...get<string[]>("my.requests", [])].slice(0, 50)),
  keys: () => get<Record<string, string>>("my.rooms", {}),
  addKey: (id: number, key: string) => set("my.rooms", { ...get<Record<string, string>>("my.rooms", {}), [id]: key }),
};
export const today = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
export const addDays = (d: string, n: number) => new Date(Date.parse(d + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
export const dayLabel = (d: string) => new Date(d + "T00:00:00+09:00").toLocaleDateString("ko-KR", { month: "numeric", day: "numeric", weekday: "short", timeZone: "Asia/Seoul" });
/** 영문 날짜 한 줄: "Sun, Nov 9" (지금은 화면에서 쓰지 않는다) */
export const dayLabelEn = (d: string) => new Date(d + "T00:00:00+09:00").toLocaleDateString("en-US", { month: "short", day: "numeric", weekday: "short", timeZone: "Asia/Seoul" });
export const hm = (m: number) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`;
export const statusLabel: Record<string, string> = { pending: "대기", approved: "승인", rejected: "반려", withdrawn: "회수" };
const isoDay = (s: unknown): s is string => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s);
/** "2026-11-12" → "11월 12일 (목)" (dropMonth 면 "12일 (목)") */
export const dateKo = (d: string, dropMonth = false) => {
  const t = new Date(d + "T00:00:00+09:00");
  const wd = t.toLocaleDateString("ko-KR", { weekday: "short", timeZone: "Asia/Seoul" });
  return `${dropMonth ? "" : `${Number(d.slice(5, 7))}월 `}${Number(d.slice(8))}일 (${wd})`;
};
/** 서류 칸에 찍는 값. 날짜는 한국어로, 하루짜리 기간은 한 번만, 여러 날은 「11월 17일 (화) ~ 18일 (수) · 2일」 */
export const fieldText = (v: unknown, unit?: string) => {
  if (Array.isArray(v) && v.length === 2 && isoDay(v[0]) && isoDay(v[1])) {
    const [a, b] = v as [string, string];
    if (a === b) return dateKo(a);
    const days = Math.round((Date.parse(b) - Date.parse(a)) / 864e5) + 1;
    return `${dateKo(a)} ~ ${dateKo(b, a.slice(0, 7) === b.slice(0, 7))} · ${days}일`;
  }
  if (isoDay(v)) return dateKo(v);
  return Array.isArray(v) ? v.join(" ~ ") : typeof v === "number" ? `${v.toLocaleString("ko-KR")}${unit ?? ""}` : String(v ?? "");
};
/** 서류 번호: 「No. 2026-11-09-3」 (신청일 + 일련번호). 일련번호가 없으면 조회 코드 */
export const docNo = (r: { id?: number; code: string; created_at?: string }) =>
  r.id && r.created_at ? `No. ${new Date(r.created_at.replace(" ", "T") + "Z").toLocaleDateString("sv-SE", { timeZone: "Asia/Seoul" })}-${r.id}` : r.code;
