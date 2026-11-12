# DESIGN.md — 사내 신청 (approvals v3, 「사내 신청함」)

이 파일은 이 프로젝트의 디자인 결정을 한 곳에 적는다. 나중에 이 프로젝트를 고치는 에이전트는 코드를 뒤지기
전에 이 파일을 읽는다. 토큰의 원본은 `src/styles.css` 의 `@theme static` 블록(어두운 테마)과
`:root[data-theme="light"]` 블록(밝은 테마)이다 — 이 표와 어긋나면 CSS 가 맞다.

## 한 줄

「검정 바탕의 조용한 업무 도구 위에 결재 서류 한 장 — 결재선에 붉은 도장이 내려앉고 레일이 에메랄드로 차오른다」.
UI 는 Lovable `conduit-approvals` 에서 옮겨 왔다(docs/ASSETS.md).

## 정체성 (template.json 과 같은 값)

| 항목 | 값 |
|---|---|
| grammar | `live-surface` — 첫 화면이 작동하는 신청함. 마케팅 문단 없음 |
| ground | `dark` 기본(conduit 의 `.dark`), 오른쪽 위 해/달 버튼으로 밝은 화면(conduit 의 `:root` 값). 고른 값은 `localStorage.theme`, `index.html` 의 한 줄 스크립트가 첫 페인트 전에 적용 |
| type_pair | `Inter`(conduit 의 서체: 라틴·숫자·제목) + `Pretendard Variable`(한글). 한 스택 `"Inter", "Pretendard Variable", …` 이라 한 줄 안에서 숫자는 Inter, 한글은 Pretendard. 문서 번호만 `JetBrains Mono` |
| signature move | 결재선(`ApprovalLine`, `src/components/Doc.tsx`): 신청 → `kinds[].line`(팀장 → 재무) 가 결재란 칸으로 한 줄. 결재자가 찍으면 그 칸에 붉은 도장이 `stamp` 로 내려앉고 다음 레일이 `rail-fill` 로 에메랄드로 차오르며 다음 칸이 점선 `breathe`. 신청함은 20초마다 다시 읽어 같은 움직임. 화면에서 둥근 것은 도장(과 타임라인 점·아바타)뿐 |
| nav | conduit AppSidebar: 데스크톱 256px 검정 사이드바(로고 상자 + 앱 이름·회사, 「신청」 묶음의 h-10 칸 메뉴, 아래에 내 이름·부서) + 본문 위 h-14 막대(테마 버튼, 결재함에서는 「결재자」 표시). 폰: 위 막대 + 아래 탭 3개 |
| hero | conduit Dashboard: PageHeader(제목·설명·「새 신청」) → 숫자 카드 4장(전체·결재 대기·승인·반려·회수) → 신청 카드 목록 + 서류 |
| acts | `/` 신청함 → `/new` 종류 카드 + 서식(결재선 미리보기) → `/rooms` 날 × 회의실 30분 격자 → `/admin` 결재함(숫자 카드 3장, 대기/처리됨 탭, 목록 + 서류, 칸 단위 승인·반려) |
| close | 서류 발치의 「처리 기록」 타임라인(conduit ActivityTimeline) + 신청자 「신청 회수」 / 결재자 「다음 대기 건」 |

## 토큰 (어두운 / 밝은)

| 토큰 | 어두운 | 밝은 | 쓰임 |
|---|---|---|---|
| `--color-ground` | `#000000` | `#f8f9fb` | 앱 바탕. 본문 영역에 `.bg-dots`(10px 점, `--color-dot`) |
| `--color-surface` / `--color-raised` | `#000` / `#0d0d0d` | `#fff` / `#fff` | 카드(테두리로 뜬다) / 시트·대화상자 |
| `--color-ground-2` | `#1f1f1f` | `#eceef2` | hover, 아이콘 상자, 진행 막대 바탕 |
| `--color-ink` / `-2` / `-3` | `#fafafa` / `#bfbfbf` / `#8c8c8c` | `#1f2633` / `#4a5263` / `#6b7383` | 글자 3단 |
| `--color-line` / `--color-line-strong` | `#242424` / `#484646` | `#dce1e7` / `#a9b3bf` | 카드 테두리 / hover 테두리 |
| `--color-accent` | `#33cc99` (글씨 `#0a0a0a`) | `#148a61` (글씨 흰색) | 주 버튼, 선택 카드 테두리, 레일, 접수 도장, 승인 배지. 밝은 화면은 흰 글씨가 읽히도록 한 단계 어둡게 |
| `--color-warn` | `#e9a923` | `#a86d07` | 「팀장 대기」 배지, 기다리는 칸 |
| `--color-danger` / `--color-seal` | `#db4f4f` / `#e0453c` | `#c93a3a` / `#c8322b` | 반려 / 인주(승인·반려 도장 모두 붉다) |
| `--radius-*` | `0` | `0` | conduit `--radius: 0`. 모서리 없는 카드·버튼·입력 |

배지는 conduit StatusBadge 방식: 상태색 18% 바탕 + 상태색 글씨(`.badge[data-s]`).

## 타입 스케일

| 역할 | 클래스 | 값 |
|---|---|---|
| 페이지 제목 | `.page-title` | Inter/Pretendard 700, `--step-3`(26→30px), -0.025em |
| 숫자 카드 값 | `.metric-value` | 700, 30→36px, tabular |
| 서류 머리 영문 한 줄 | `.eyebrow` | 11px 600 대문자 0.12em ink-3 (`kinds[].docEn`) |
| 서류 제목 | `.doc-title` | 650, 21→24px |
| 본문·항목 표 | — | 14–15px, 행간 1.6 |
| 문서 번호 | `.mono` | JetBrains Mono 11px |

## 모션

| 어디 | 무엇 |
|---|---|
| 페이지 머리·숫자 카드·목록 카드 | conduit fade-up: 8px 아래에서 0.4s, 50ms 간격. **위치만 움직이고 투명에서 시작하지 않는다**(멈춘 캡처·느린 기기에서 글이 가려지던 문제) |
| 시그니처 | 도장 `stamp` 0.55s, 레일 `rail-fill` 0.55s(0.35s 뒤), 대기 칸 `breathe` 2.4s 반복 |
| 상세 전환 | `.rise` 0.28s |
| hover/press | 카드 테두리가 `line-strong` 으로, 버튼·칩 `scale(.98)` |
| reduced-motion | 전부 정지, 최종 상태 유지 |

## 상태 · 빈 화면

- 견본 모드: 이 기기에서 낸 신청이 없으면 `content.sampleCodes` 7건을 읽고 「견본 신청함이에요」. 배포에는 `seed.sql` 이 없으므로 빈 상태(「이 기기에서 낸 신청이 없어요 / 첫 신청 쓰기」).
- 결재함: 키 없으면 「결재자만 열 수 있어요」. 승인 버튼은 칸 이름을 단다(「팀장 승인」), 반려는 사유 필수.
- 회의실: 내 예약은 방 색으로 꽉 차고(눌러서 취소), 남의 예약은 방 색 24% + 왼쪽 선, 지난 칸은 빗금, 지금은 붉은 선.

## 폰 (375 / 402)

숫자 카드 2×2, 신청 카드를 누르면 바로 아래에 서류가 펼쳐진다(서류는 DOM 에 한 번). 새 신청의 종류는 3칸 카드,
날짜 두 칸은 한 줄에 나눠 앉는다. 회의실 격자는 카드 안에서만 옆으로 밀린다(`min-w-[360px]`). 아래 탭 높이만큼
본문 아래 여백(`pb-28`). `test/checks.mjs` 가 화면마다 `scrollWidth ≤ 화면 폭`을 직접 잰다.

## 미디어

이미지 없음. 화면의 그림은 CSS 로 그린 결재선·도장·격자다. 생성 0장, 0 크레딧.
