# 사내 신청함: 결재선 + 회의실

휴가·비품 구매·출장 신청(종류·항목·결재선은 `content.ts`), 신청함(목록 + 결재선이 보이는 서류, 회수), 결재자 화면(칸 단위 승인·반려 사유·CSV),
회의실 시간표(30분 칸, 겹침·지난 시간 차단, 예약한 기기에서만 취소). 회사 전용 배포. 디자인 결정은 `DESIGN.md`, 판정은 `design-qa.md`.

| 고칠 것 | 파일 |
|---|---|
| 회사·부서·신청 종류·항목·결재선(`line`)·서류 머리 한 줄(`docEn`)·회의실·견본 번호 | `src/content.ts` |
| 신청 종류 아이콘 | `src/components/icons.ts` |
| 서류 모양(머리, 결재선 `ApprovalLine`, 항목 표, 처리 기록 `Timeline`) | `src/components/Doc.tsx` |
| 신청 카드 목록 + 서류 나란히/펼침 | `src/components/Inbox.tsx` |
| 페이지 머리·숫자 카드·빈 상태·테마 버튼 | `src/components/ui.tsx` |
| 사이드바·위 막대·아래 탭 | `src/components/Shell.tsx` |
| 토큰(색·서체·결재선 모션, 어두운/밝은 두 벌) | `src/styles.css` |
| 사용자 이름·부서(플랫폼 신원으로 바꿀 곳) | `src/lib/me.ts` |
| 미리보기 견본 행(배포 안 됨) | `seed.sql` |

| 경로 | 화면 |
|---|---|
| `/` | 신청함(홈) — 내 신청, 없으면 견본 |
| `/new` | 새 신청 서식 |
| `/mine` | `/` 와 같음(옛 주소) |
| `/rooms` | 회의실 날 격자 |
| `/admin#k=<ADMIN_TOKEN>` | 결재함 |

API: `POST /api/requests` · `GET /api/requests?codes=` (결재선 `decisions` 포함) · `POST /api/requests/:code/withdraw` · `GET /api/rooms?date=` · `POST /api/rooms/book` · `DELETE /api/rooms/:id` ·
소유자 `GET /api/admin/requests` · `POST /api/admin/requests/:id` (`{decision, comment, by, step}` — 결재선의 다음 칸에 찍는다) · `GET /api/admin/requests.csv` · `DELETE /api/admin/rooms/:id`.
