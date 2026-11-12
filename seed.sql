-- 미리보기용 견본 행(배포되지 않는다). 신청함이 빈 화면으로 열리지 않도록 신청 7건·결재 기록·오늘/내일 회의실 예약을 넣는다.
-- 번호는 content.ts 의 sampleCodes 와 같다. id 는 1–7 로 두어 새로 들어오는 신청이 항상 더 큰 id(= 목록 위)를 갖게 한다. 날짜는 실행 시각 기준(KST = UTC+9)으로 계산한다.
INSERT OR IGNORE INTO request (id, code, kind, requester, department, fields, status, created_at) VALUES
  (7, 'SAMPLE01', 'purchase', '김하늘', '디자인', '{"item":"태블릿 거치대","amount":89000,"link":"","reason":"드로잉 태블릿을 모니터 옆에 세워 두고 쓰려고요. 지금은 책상에 눕혀 두어 목이 아픕니다."}', 'pending', datetime('now', '-26 hours')),
  (5, 'SAMPLE02', 'leave', '이준호', '개발', '{"type":"연차","period":["' || date('now', '+9 hours', '+8 days') || '","' || date('now', '+9 hours', '+9 days') || '"],"reason":"가족 여행"}', 'pending', datetime('now', '-3 hours')),
  (6, 'SAMPLE07', 'trip', '정서연', '영업', '{"where":"대전 고객사","period":["' || date('now', '+9 hours', '+3 days') || '","' || date('now', '+9 hours', '+3 days') || '"],"budget":64000,"purpose":"도입 검토 중인 고객사 현장 데모. KTX 왕복과 식대."}', 'pending', datetime('now', '-35 minutes'));
INSERT OR IGNORE INTO request (id, code, kind, requester, department, fields, status, decided_by, comment, decided_at, created_at) VALUES
  (4, 'SAMPLE03', 'trip', '정서연', '영업', '{"where":"부산 전시회","period":["' || date('now', '+9 hours', '+12 days') || '","' || date('now', '+9 hours', '+13 days') || '"],"budget":380000,"purpose":"BEXCO 산업전 참관, 신규 리드 발굴. 1박 2일."}', 'approved', '한수아', '숙박은 법인카드로 결제해 주세요.', datetime('now', '-2 days'), datetime('now', '-4 days')),
  (3, 'SAMPLE04', 'leave', '김하늘', '디자인', '{"type":"오후 반차","period":["' || date('now', '+9 hours', '-2 days') || '","' || date('now', '+9 hours', '-2 days') || '"],"reason":"병원 진료"}', 'approved', '박지훈', NULL, datetime('now', '-5 days'), datetime('now', '-6 days')),
  (2, 'SAMPLE05', 'purchase', '최민재', '마케팅', '{"item":"모니터 암","amount":129000,"link":"","reason":"듀얼 모니터 배치 때문에 책상이 좁습니다."}', 'rejected', '박지훈', '이번 분기 비품 예산이 끝났어요. 다음 달 1일 이후에 다시 올려 주세요.', datetime('now', '-4 days'), datetime('now', '-5 days')),
  (1, 'SAMPLE06', 'purchase', '이준호', '개발', '{"item":"기계식 키보드","amount":158000,"link":"","reason":"키 입력이 자주 씹힙니다."}', 'withdrawn', NULL, NULL, NULL, datetime('now', '-8 days'));
INSERT OR IGNORE INTO decision (request_id, step, station, decision, decided_by, comment, created_at) VALUES
  (7, 0, '팀장', 'approved', '박지훈', '거치대는 공용 비품 창고 확인 후 없으면 구매.', datetime('now', '-2 hours')),
  (4, 0, '팀장', 'approved', '박지훈', NULL, datetime('now', '-3 days')),
  (4, 1, '재무', 'approved', '한수아', '숙박은 법인카드로 결제해 주세요.', datetime('now', '-2 days')),
  (3, 0, '팀장', 'approved', '박지훈', NULL, datetime('now', '-5 days')),
  (2, 0, '팀장', 'rejected', '박지훈', '이번 분기 비품 예산이 끝났어요. 다음 달 1일 이후에 다시 올려 주세요.', datetime('now', '-4 days'));
-- 회의실: 오늘(KST)과 내일. 취소 키는 아무도 모르는 값이라 소유자 화면에서만 지울 수 있다.
INSERT OR IGNORE INTO room_booking (id, room, date, start_min, end_min, title, booker, cancel_key_hash) VALUES
  (1, 'a',   date('now', '+9 hours'), 600, 660, '주간 스탠드업', '이준호', 'seed0000000000000000000000000000000000000000000000000000000000ee'),
  (2, 'b',   date('now', '+9 hours'), 780, 870, '디자인 싱크', '김하늘', 'seed0000000000000000000000000000000000000000000000000000000000ee'),
  (3, 'big', date('now', '+9 hours'), 840, 960, '전사 공유회', '경영지원', 'seed0000000000000000000000000000000000000000000000000000000000ee'),
  (4, 'a',   date('now', '+9 hours'), 990, 1020, '1:1 면담', '박지훈', 'seed0000000000000000000000000000000000000000000000000000000000ee'),
  (5, 'b',   date('now', '+9 hours', '+1 day'), 600, 660, '스프린트 계획', '이준호', 'seed0000000000000000000000000000000000000000000000000000000000ee'),
  (6, 'a',   date('now', '+9 hours', '+1 day'), 780, 840, '채용 면접', '경영지원', 'seed0000000000000000000000000000000000000000000000000000000000ee'),
  (7, 'big', date('now', '+9 hours', '+1 day'), 600, 720, '분기 리뷰', '정서연', 'seed0000000000000000000000000000000000000000000000000000000000ee');
