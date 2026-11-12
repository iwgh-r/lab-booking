# 사내 신청함: 결재선 + 회의실 — 에이전트 지침

사용자는 작은 조직의 관리자다. **회사 전용(visibility: tenant)으로 배포**한다: BAZE 로그인한 같은 회사 사람만 연다. 결재자는 `/admin#k=<ADMIN_TOKEN>` 링크를 받는다. 코드를 고치기 전에 `DESIGN.md` 를 읽는다.

## 1. 먼저 물을 것
- 회사 이름, 부서 목록, 신청 종류(휴가·비품·출장 외 더 필요한 것)와 각 항목, **종류별 결재선**(휴가는 팀장만, 비품·출장은 팀장 → 재무가 기본), 회의실(이름·인원)과 운영 시간, 결재자

## 2. 고칠 곳
- **`src/content.ts` 한 파일만**: company, appName, appNameEn(서류 머리 작은 대문자 줄의 기본값), departments, kinds(종류마다 doc 서류 제목·docEn 머리 한 줄(영문 또는 한글)·icon·hint·**line 결재선**·fields: date·daterange·number·text·long·choice), rooms(seats·floor·color), roomHours, roomSlotMinutes, retentionDays, sampleCodes.
- 종류 아이콘은 lucide 이름을 `src/components/icons.ts` 에 등록해 쓴다. 이모지는 쓰지 않는다.
- 화면(UI 는 Lovable conduit-approvals 에서 옮겨 왔다): `/` 신청함 = 숫자 카드 4장 + 신청 카드 목록 + 서류(1024px 이상 나란히, 좁으면 고른 카드 아래 펼침, `components/Inbox.tsx`), `/new` 종류 카드 + 서식, `/rooms` 격자, `/admin` 결재함. 틀(사이드바·위 막대·아래 탭)은 `components/Shell.tsx`, 페이지 머리·숫자 카드·빈 상태·테마 버튼은 `components/ui.tsx`. 서류와 처리 기록 타임라인은 `components/Doc.tsx` 이고 DOM 에 한 번만 그린다(테스트가 글자로 찾는다).
- 색·서체는 `src/styles.css` 의 토큰만 바꾼다. **두 군데**: `@theme static`(어두운 테마, 기본)과 `:root[data-theme="light"]`(밝은 테마). 주색은 `--color-accent`(에메랄드), 도장은 `--color-seal`(인주), 서체는 `--font-body`(Inter + Pretendard). 밝은 화면을 기본으로 하려면 `index.html` 의 테마 스크립트에서 저장값이 없을 때 `light` 를 넣는다. 모서리는 일부러 0 이다.
- 항목 `id` 와 결재선 칸 순서는 한 번 받은 뒤 바꾸지 않는다(기존 신청·`decision.step` 이 어긋난다). 칸을 **끝에 더하는** 것은 된다. 서버 검증·화면·CSV 가 이 정의 하나로 함께 바뀐다.

## 3. 변형
- 학과 사무실: kinds 를 비품·시설 예약·증명서로, line 을 [조교] / [조교, 학과장]. rooms 를 세미나실·실험실로.
- 공유 오피스: kinds 를 비우고 회의실만 쓰려면 `routes.tsx` 에서 `/` 를 `Rooms` 로 바꾸고 레일에서 신청함·새 신청을 뺀다.

## 4. 지킬 것
- 이름·부서는 지금은 사용자가 적는다(`src/lib/me.ts`). 플랫폼이 회사 전용 앱에 로그인 사용자 헤더를 넘기게 되면 그 값으로 채우고 입력칸을 없앤다 — 그 전에 다른 로그인을 만들지 않는다.
- 결재는 항상 결재선의 **다음 칸**에만 찍힌다(건너뛰기 없음). 반려에는 사유가 필수, 반려는 어느 칸에서든 신청을 끝내고, 승인은 마지막 칸에서만 끝낸다. 한 칸은 한 번만(`UNIQUE(request_id, step)`), 화면이 본 칸(`step`)과 다르면 409. 회의실은 한 SQL 문으로 겹침 없이 넣는다 — 동시에 눌러도 하나만 들어간다.
- `seed.sql` 은 미리보기 전용이다. 견본 번호를 바꾸면 `content.sampleCodes` 도 같이 바꾼다. 배포된 앱은 견본 없이 빈 상태로 시작하는 것이 맞다.
- 결재선 밖에 새 모션을 더하지 않는다(페이지 머리·카드가 8px 떠오르는 것만 있다 — 투명에서 시작하는 애니메이션은 쓰지 않는다). 도장은 승인도 붉다(인주).
- 알림(메일·메신저)은 없다(v1). 결재자는 결재함을 열어 확인하고, 신청자 화면은 20초마다 다시 읽는다.

## 5. 확인
- `cd templates && node _tools/check.mjs approvals`; 신청 하나(비품 구매) → 신청함에 「팀장 대기」 → 결재함에서 「팀장 승인」 → 도장이 찍히고 「재무 승인」 → 처리됨; 회의실 내일 14:00 예약·취소.


## Wave 4 (2026-11-09)
- `company` 에는 실제 회사 이름을 넣는다(견본은 「다온테크」). 「○○」 같은 빈칸 표시는 쓰지 않는다.
- 회의실 예약은 예약 시트의 「예약자」 칸으로 받는다. 새 신청을 먼저 할 필요가 없다.
- 입력 예시는 `fields[].placeholder`.

## Wave 7 (2026-11-09) — conduit UI
- 화면 틀·카드·배지·타임라인은 Lovable conduit-approvals 에서 옮겨 왔다(docs/ASSETS.md). 기능(API·결재선·회의실·견본)은 v2 와 같다.
- 항목 하나 더하기: `content.ts` 의 그 종류 `fields` 끝에 `{ id, label, type }` 를 더한다. 서버 검증(`worker/index.ts` 의 `check`)·서식·서류 표·CSV 가 이 정의를 읽으므로 다른 파일은 고치지 않는다. `test/checks.mjs` 에 그 항목을 채우는 줄을 더한다.
