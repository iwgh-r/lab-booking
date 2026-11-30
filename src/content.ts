// 과학실 예약: 호실·교시 규칙은 여기 한 곳. 화면과 서버가 같이 읽는다.
export const appName = "과학실 사용 예약";
export const rooms = ["501호", "502호", "기타"] as const;
export const OTHER = "기타";
export const windowDays = 14;

// 요일(0=일 … 6=토) → 신청할 수 있는 시간. 주말은 비어 있다.
export const slotsByWeekday: Record<number, string[]> = {
  0: [], 6: [],
  1: ["야자1", "야자2"], 2: ["야자1", "야자2"], 3: ["야자1", "야자2"],
  4: ["6교시", "7교시", "8교시", "야자1", "야자2"],
  5: ["3교시", "4교시", "야자1", "야자2"],
};
export const slotOrder = ["3교시", "4교시", "6교시", "7교시", "8교시", "야자1", "야자2"];
export const weekdayName = ["일", "월", "화", "수", "목", "금", "토"];

export const statusLabel: Record<string, string> = { pending: "대기 중", approved: "수락", rejected: "거절", cancelled: "취소" };

/** 상태 글자. 수락·거절은 처리한 선생님 이름을 괄호로 붙인다. */
export const statusText = (b: { status: string; decided_by?: string | null }) => statusLabel[b.status] + ((b.status === "approved" || b.status === "rejected") && b.decided_by ? ` (${b.decided_by})` : "");

/** YYYY-MM-DD 문자열의 요일(시간대와 무관하게 계산). */
export const weekdayOf = (date: string) => new Date(date + "T00:00:00Z").getUTCDay();
export const slotsFor = (date: string) => slotsByWeekday[weekdayOf(date)] ?? [];
export const addDays = (date: string, n: number) => new Date(Date.parse(date + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
export const todayKST = () => new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10);
export const windowDates = (today = todayKST()) => Array.from({ length: windowDays }, (_, i) => addDays(today, i));
/** 7. 10. (목) 같은 짧은 표기 */
export const shortDate = (d: string) => `${+d.slice(5, 7)}월 ${+d.slice(8, 10)}일 (${weekdayName[weekdayOf(d)]})`;
