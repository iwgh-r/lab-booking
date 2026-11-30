# 과학실 사용 예약 앱

학생은 학번 4자리 + 이름으로 로그인해 과학실 사용을 신청하고, 담당 선생님이 수락·거절하는 웹앱(PWA)입니다. 누구나 가져가서 고쳐 쓸 수 있어요(MIT).

## 바로 실행해 보기
```
git clone https://github.com/iwgh-r/lab-booking.git
cd lab-booking
npm install
ADMIN_TOKEN=원하는비밀번호 npm run dev
```
- 학생 화면: http://localhost:5173
- 선생님 화면: http://localhost:5173/admin (위에서 정한 비밀번호 + 선생님 성함)
- 데이터는 내 컴퓨터의 임시 DB에 저장돼요(`schema.sql`이 자동 적용).

## 기술 구성
- 화면: Vite + React + Tailwind (`src/`)
- 서버: Cloudflare Worker + Hono (`worker/`), 데이터: Cloudflare D1 (`schema.sql`)
- 푸시 알림: 서비스워커(`public/sw.js`) + 직접 구현한 웹 푸시(`worker/push.ts`)
- 호실·교시 규칙은 `src/content.ts` 한 곳에서 바꿉니다.

## 화면
- `/` 신청하기: 팀 정보 → 날짜(오늘부터 14일) → 교시(여러 개) → 호실(남은 팀 수 표시) → 공개/비공개
- `/mine` 신청 현황: 대기·수락·거절 탭, 검색, 내 신청만 보기, 취소, 새 답변 알림
- `/admin` 선생님: 대기 목록, 달력, 시간표, 리스트 표, 수락·거절+메시지, 설정(이름·알림·CSV·새 학년 시작)

## 규칙
- 목요일 6·7·8교시+야자1·2 / 금요일 3·4교시+야자1·2 / 그 외 평일 야자1·2 / 주말은 선생님께 문의
- 호실 501호·502호·기타(직접 입력). 수용 팀 수는 정하지 않으면 제한 없음
- 수락된 같은 호실·시간과 겹치면 서버가 막음
- 비공개 신청은 현황에 호실·시간·상태만 보임. 선생님 메시지는 본인과 선생님만 봄
- 답변 확인 여부는 서버(`booking.seen_at`)에 저장. `useMine`은 user 객체가 아닌 학번(sid)에 의존해야 무한 새로고침이 없음

## 내 Cloudflare 계정에 배포
1. `npx wrangler d1 create lab-booking` 후 나온 id를 `wrangler.jsonc`의 `database_id`에 넣고 `database_name`을 맞춥니다.
2. `npx wrangler d1 execute lab-booking --remote --file=schema.sql`
3. `npm run build`
4. `npx wrangler secret put ADMIN_TOKEN` (선생님 비밀번호)
5. `npx wrangler deploy`
- `/mine`, `/admin` 새로고침이 되려면 `dist/mine/index.html`, `dist/admin/index.html`에 `dist/index.html`을 복사하거나 SPA 설정을 켜야 합니다.
- 스키마를 바꾸면 배포 DB에 `ALTER TABLE`을 직접 실행해야 합니다.

## 알려진 한계
- 아이패드 Safari는 자동 설치 창이 없어 「공유 → 홈 화면에 추가」 안내만 가능
- 학번+이름만 알면 그 계정으로 로그인 가능(비밀번호 없음, 의도된 선택)
- 실제 기기 설치와 한국 현장 속도는 직접 확인하지 못함
