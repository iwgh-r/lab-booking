-- 배포 때 BAZE 가 이 파일을 적용한다. 더하기만 한다.
CREATE TABLE IF NOT EXISTS rate_limit (key TEXT PRIMARY KEY, count INTEGER NOT NULL, window_start INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS booking (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL UNIQUE,
  team TEXT NOT NULL,
  student TEXT NOT NULL,
  teacher TEXT NOT NULL,
  room TEXT NOT NULL,
  date TEXT NOT NULL,
  slots TEXT NOT NULL,                 -- JSON 배열
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'cancelled')),
  is_public INTEGER NOT NULL DEFAULT 1,
  student_id INTEGER,
  reply TEXT,
  decided_at TEXT,
  decided_by TEXT,
  seen_at TEXT,                        -- 학생이 확인한 답변 시각(= decided_at 이면 확인함)
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS booking_date ON booking (date);
-- 웹 푸시: 알림을 받겠다고 한 기기. role=admin 은 선생님 기기, student 는 신청 번호(code)에 묶인 학생 기기.
CREATE TABLE IF NOT EXISTS push_sub (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  endpoint TEXT NOT NULL UNIQUE,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin', 'student')),
  code TEXT,
  student_id INTEGER,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS push_code ON push_sub (code);
-- 푸시 서명 키(처음 쓸 때 서버가 만들어 둔다). 앱 내부용.
CREATE TABLE IF NOT EXISTS push_key (id INTEGER PRIMARY KEY CHECK (id = 1), pub TEXT NOT NULL, priv TEXT NOT NULL);
-- 학생 계정: 학번 4자리 + 이름 + 숫자 1~4자리 비밀번호(소금과 함께 저장). 잊으면 선생님이 ‘재설정 허용’을 눌러 주고 학생이 직접 새로 정한다(아무도 기존·새 비밀번호를 알 수 없다).
CREATE TABLE IF NOT EXISTS student (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  sid TEXT NOT NULL,
  name TEXT NOT NULL,
  pin_hash TEXT NOT NULL,
  reset_ok INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (sid, name)
);
CREATE TABLE IF NOT EXISTS student_session (token TEXT PRIMARY KEY, student_id INTEGER NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE INDEX IF NOT EXISTS booking_student ON booking (student_id);
-- 호실·날짜·시간별로 선생님이 정한 수용 팀 수. 없으면 1팀.
CREATE TABLE IF NOT EXISTS capacity (date TEXT NOT NULL, room TEXT NOT NULL, slot TEXT NOT NULL, max INTEGER NOT NULL, PRIMARY KEY (date, room, slot));
