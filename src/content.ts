// 사내 결재·회의실 앱의 모든 설정은 이 파일 하나에 있다. 회사에 맞출 때는 이 파일만 고친다.
// 회사 전용(visibility: tenant)으로 배포한다: BAZE 로그인한 같은 회사 사람만 열 수 있다.

export type Field = { id: string; label: string; type: "date" | "daterange" | "number" | "text" | "long" | "choice"; options?: string[]; required?: boolean; unit?: string; placeholder?: string };
// icon 은 lucide 아이콘 이름 중 src/components/icons.ts 에 등록된 것. 새 아이콘은 그 파일에 한 줄 더한다.
// line 은 결재선: 신청자 다음에 도장이 찍히는 칸의 이름, 순서대로. 마지막 칸이 승인하면 신청이 승인된다.
// docEn 은 서류 제목 위 작은 대문자 한 줄(예: LEAVE REQUEST). 한글로 두어도 된다.
export type Kind = { id: string; name: string; doc: string; docEn: string; icon: string; hint: string; line: string[]; fields: Field[] };

export const content = {
  company: "다온테크",
  appName: "사내 신청함",
  appNameEn: "Request",         // 서류 머리 작은 대문자 줄(eyebrow)의 기본값. 종류마다 docEn 이 있으면 그것을 쓴다
  departments: ["경영지원", "개발", "디자인", "영업", "마케팅"],
  kinds: [
    { id: "leave", name: "휴가", doc: "휴가 신청서", docEn: "Leave Request", icon: "palm", hint: "연차·반차·병가·경조사", line: ["팀장"], fields: [
      { id: "type", label: "종류", type: "choice", options: ["연차", "오전 반차", "오후 반차", "병가", "경조사"], required: true },
      { id: "period", label: "기간", type: "daterange", required: true },
      { id: "reason", label: "사유", type: "text", placeholder: "예: 병원 진료, 가족 행사" },
    ] },
    { id: "purchase", name: "비품 구매", doc: "비품 구매 요청서", docEn: "Purchase Request", icon: "cart", hint: "업무에 필요한 물건", line: ["팀장", "재무"], fields: [
      { id: "item", label: "품목", type: "text", required: true, placeholder: "예: 노트북 거치대" },
      { id: "amount", label: "금액", type: "number", unit: "원", required: true },
      { id: "link", label: "구매 링크", type: "text", placeholder: "https://" },
      { id: "reason", label: "필요한 이유", type: "long", required: true },
    ] },
    { id: "trip", name: "출장", doc: "출장 신청서", docEn: "Business Trip", icon: "train", hint: "외근·지방·해외 출장", line: ["팀장", "재무"], fields: [
      { id: "where", label: "출장지", type: "text", required: true, placeholder: "예: 부산 BEXCO" },
      { id: "period", label: "기간", type: "daterange", required: true },
      { id: "budget", label: "예상 경비", type: "number", unit: "원" },
      { id: "purpose", label: "목적", type: "long", required: true },
    ] },
  ] as Kind[],
  rooms: [
    { id: "a", name: "회의실 A", seats: 4, floor: "3층", color: "#2f6f9f" },
    { id: "b", name: "회의실 B", seats: 8, floor: "3층", color: "#6b5aa6" },
    { id: "big", name: "대회의실", seats: 20, floor: "5층", color: "#2f7d5b" },
  ],
  roomHours: [9, 20] as [number, number],
  roomSlotMinutes: 30,
  retentionDays: 365,   // 처리된 신청·지난 예약 보존 기간
  // 이 기기에서 낸 신청이 아직 없을 때 신청함이 비어 보이지 않도록 보여 주는 견본 번호(seed.sql 의 행).
  // 배포에는 seed.sql 이 적용되지 않으므로 실제 서비스에서는 그냥 빈 상태가 된다.
  sampleCodes: ["SAMPLE01", "SAMPLE02", "SAMPLE03", "SAMPLE04", "SAMPLE05", "SAMPLE06", "SAMPLE07"],
};

export const kindOf = (id: string) => content.kinds.find(k => k.id === id);
export const lineOf = (kind: string) => kindOf(kind)?.line ?? ["결재"];
