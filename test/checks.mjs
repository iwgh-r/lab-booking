export const thumb = "desktop";
export const pages = ["/new", "/rooms"];
export const uiOnAll = true;
// 세 화면 크기가 같은 D1 을 쓰므로 회의실 예약 칸을 크기마다 다르게 고른다
const slot = { iphone16pro: ["회의실 B", "14:00", "15:00", "디자인 리뷰"], iphonese: ["회의실 A", "15:00", "16:00", "주간 회의"], desktop: ["대회의실", "16:00", "17:00", "분기 결산"] };

export async function api({ call, assert, owner }) {
  let n = 0;
  const ok = (c, m) => { assert(c, m); n++; };
  const req = body => call("/api/requests", { method: "POST", body: JSON.stringify({ requester: "김사원", department: "개발", ...body }) });
  let r = await req({ kind: "leave", fields: { type: "연차", period: ["2026-11-03", "2026-11-01"] } });
  ok(r.status === 400 && /기간/.test(r.body.error), "date range order checked");
  r = await req({ kind: "leave", fields: { type: "휴식", period: ["2026-11-03", "2026-11-04"] } });
  ok(r.status === 400, "choice must be an option");
  r = await req({ kind: "purchase", fields: { item: "모니터", amount: "-5", reason: "x" } });
  ok(r.status === 400, "amount must be a non-negative number");
  r = await req({ kind: "leave", department: "총무", fields: { type: "연차", period: ["2026-11-03", "2026-11-04"] } });
  ok(r.status === 400, "department must be listed");
  r = await req({ kind: "leave", fields: { type: "연차", period: ["2026-11-03", "2026-11-04"], reason: "가족 여행" } });
  ok(r.status === 201, "leave ok");
  const c1 = r.body.code;
  r = await req({ kind: "purchase", fields: { item: "모니터 암", amount: "89,000", reason: "목 통증" } });
  const c2 = r.body.code;
  r = await call(`/api/requests?codes=${c1},${c2}`);
  ok(r.body.rows.length === 2 && r.body.rows.find(x => x.code === c2).fields.amount === 89000, "my list + amount parsed");
  ok(Array.isArray(r.body.rows[0].decisions) && r.body.rows[0].decisions.length === 0, "fresh request has an empty approval line");
  r = await call("/api/requests?codes=SAMPLE01,SAMPLE03");
  ok(r.body.rows.length === 2 && r.body.rows.find(x => x.code === "SAMPLE01").decisions.length === 1 && r.body.rows.find(x => x.code === "SAMPLE03").status === "approved", "seeded sample requests carry their decisions");
  r = await call("/api/admin/requests");
  ok(r.status === 404, "approver hidden");
  const rows = (await call("/api/admin/requests", { headers: owner })).body.rows;
  const id1 = rows.find(x => x.code === c1).id, id2 = rows.find(x => x.code === c2).id;
  r = await call(`/api/admin/requests/${id1}`, { method: "POST", headers: owner, body: JSON.stringify({ decision: "rejected", comment: "" }) });
  ok(r.status === 400, "reject needs a reason");
  r = await call(`/api/admin/requests/${id1}`, { method: "POST", headers: owner, body: JSON.stringify({ decision: "approved", by: "박팀장" }) });
  ok(r.status === 200 && r.body.status === "approved" && r.body.station === "팀장", "approve (leave: one station ends the request)");
  r = await call(`/api/admin/requests/${id1}`, { method: "POST", headers: owner, body: JSON.stringify({ decision: "rejected", comment: "x" }) });
  ok(r.status === 409, "cannot decide twice");
  r = await call(`/api/requests/${c2}/withdraw`, { method: "POST" });
  ok(r.status === 200, "withdraw pending");
  r = await call(`/api/admin/requests/${id2}`, { method: "POST", headers: owner, body: JSON.stringify({ decision: "approved" }) });
  ok(r.status === 409, "withdrawn cannot be approved");
  // 두 칸 결재선(비품 구매): 팀장 승인 뒤에도 대기, 재무 승인으로 끝난다. 같은 칸을 동시에 찍으면 하나만 들어간다
  r = await req({ kind: "purchase", fields: { item: "모니터", amount: "250000", reason: "두 칸 결재선" } });
  const c3 = r.body.code;
  const id3 = (await call("/api/admin/requests", { headers: owner })).body.rows.find(x => x.code === c3).id;
  const twice = await Promise.all([1, 2].map(() => call(`/api/admin/requests/${id3}`, { method: "POST", headers: owner, body: JSON.stringify({ decision: "approved", by: "박팀장", step: 0 }) })));
  ok(twice.filter(x => x.status === 200).length === 1 && twice.some(x => x.status === 409), `concurrent stamps on one station → exactly one (${twice.map(x => x.status)})`);
  r = await call(`/api/requests?codes=${c3}`);
  ok(r.body.rows[0].status === "pending" && r.body.rows[0].decisions.length === 1 && r.body.rows[0].decisions[0].station === "팀장", "after 팀장: still pending, one stamp");
  r = await call(`/api/admin/requests/${id3}`, { method: "POST", headers: owner, body: JSON.stringify({ decision: "approved", by: "한재무" }) });
  ok(r.status === 200 && r.body.status === "approved" && r.body.station === "재무", "재무 approves → request approved");
  r = await call(`/api/requests?codes=${c3}`);
  ok(r.body.rows[0].status === "approved" && r.body.rows[0].decisions.length === 2 && r.body.rows[0].decided_by === "한재무", "two stamps on the line");
  r = await call("/api/admin/requests.csv", { headers: owner });
  ok(r.status === 200 && String(r.body).includes("팀장 승인(박팀장) → 재무 승인(한재무)"), "csv carries the approval trail");
  const d = new Date(Date.now() + 9 * 3600e3 + 864e5).toISOString().slice(0, 10);
  r = await call("/api/rooms/book", { method: "POST", body: JSON.stringify({ room: "a", date: d, start: 600, end: 660, title: "스프린트", booker: "김사원" }) });
  ok(r.status === 201 && r.body.cancelKey, "room booked 10–11");
  const { id, cancelKey } = r.body;
  r = await call("/api/rooms/book", { method: "POST", body: JSON.stringify({ room: "a", date: d, start: 630, end: 690, title: "겹침", booker: "x" }) });
  ok(r.status === 409, "overlap 409");
  r = await call("/api/rooms/book", { method: "POST", body: JSON.stringify({ room: "a", date: d, start: 660, end: 690, title: "바로 뒤", booker: "x" }) });
  ok(r.status === 201, "back-to-back ok");
  r = await call("/api/rooms/book", { method: "POST", body: JSON.stringify({ room: "b", date: d, start: 615, end: 660, title: "x", booker: "x" }) });
  ok(r.status === 400, "must align to 30 min");
  const yesterday = new Date(Date.now() + 9 * 3600e3 - 864e5).toISOString().slice(0, 10);
  r = await call("/api/rooms/book", { method: "POST", body: JSON.stringify({ room: "a", date: yesterday, start: 600, end: 660, title: "과거", booker: "x" }) });
  ok(r.status === 400, "past booking rejected");
  const same = await Promise.all([1, 2, 3].map(() => call("/api/rooms/book", { method: "POST", body: JSON.stringify({ room: "big", date: d, start: 900, end: 960, title: "동시", booker: "x" }) })));
  ok(same.filter(x => x.status === 201).length === 1, `concurrent identical bookings → exactly one (${same.map(x => x.status)})`);
  r = await call(`/api/rooms/${id}`, { method: "DELETE" });
  ok(r.status === 403, "cancel needs key");
  r = await call(`/api/rooms/${id}`, { method: "DELETE", headers: { "x-cancel-key": cancelKey } });
  ok(r.status === 200, "cancel with key");
  return n;
}

export async function ui({ page, shot, base, viewport }) {
  const [room, from, to, title] = slot[viewport] ?? slot.iphone16pro;
  const width = { iphone16pro: 402, iphonese: 375, desktop: 1440 }[viewport] ?? 402;
  // 폰에서 옆으로 밀리는 화면이 없는지(하네스의 넘침 검사가 놓치는 경우가 있어 직접 잰다)
  const noSideways = async where => {
    const sw = await page.evaluate(() => document.documentElement.scrollWidth);
    if (sw > width) throw new Error(`sideways overflow on ${where}: scrollWidth ${sw} > ${width}`);
  };
  // 홈 = 견본 신청함(작동 화면). 첫 신청을 보내면 내 신청만 보인다
  await page.getByText("견본 신청함이에요").waitFor();
  // conduit 숫자 카드 4장 + 서류의 처리 기록(타임라인)
  for (const label of ["전체 신청", "결재 대기", "승인", "반려·회수"]) await page.locator(".metric-label", { hasText: label }).first().waitFor();
  await page.getByRole("list", { name: "처리 기록" }).first().waitFor();
  await noSideways("/");
  // 테마 전환: 밝은 화면 ↔ 어두운 화면, 고른 값은 새로고침 뒤에도 남는다
  await page.getByRole("button", { name: "밝은 화면으로 보기" }).click();
  if (await page.evaluate(() => document.documentElement.dataset.theme) !== "light") throw new Error("theme toggle did not switch to light");
  await page.reload({ waitUntil: "networkidle" });
  if (await page.evaluate(() => document.documentElement.dataset.theme) !== "light") throw new Error("light theme not kept after reload");
  await page.getByRole("button", { name: "어두운 화면으로 보기" }).click();
  if (await page.evaluate(() => document.documentElement.dataset.theme) !== undefined) throw new Error("theme toggle did not switch back to dark");
  await page.getByRole("link", { name: "새 신청" }).first().click();
  await page.waitForURL(/\/new$/);
  // 라우트 전환 중에는 신청함 목록(「… · 비품 구매」 행)이 잠깐 남아 있다: 서식이 뜬 뒤에 고른다
  await page.getByText("작성 중", { exact: true }).waitFor();
  await page.getByRole("button", { name: /비품 구매/ }).click();
  await page.getByLabel("이름 *").fill("이디자");
  await page.getByLabel("부서 *").selectOption("디자인");
  await page.getByLabel(/품목/).fill("태블릿 펜");
  await page.getByLabel(/금액/).fill("129000");
  await page.getByLabel(/필요한 이유/).fill("펜촉 마모");
  await page.getByText("작성 중", { exact: true }).waitFor();
  await noSideways("/new");
  await shot("new");
  await page.getByRole("button", { name: "비품 구매 신청 보내기" }).click();
  await page.getByText("신청을 보냈어요").waitFor();
  await page.getByText("129,000원").waitFor();
  await page.getByText("팀장 대기").first().waitFor();
  await noSideways("/ after sending");
  await shot("mine");
  await page.getByRole("link", { name: "회의실" }).click();
  // 처음 온 사람도 회의실을 바로 예약한다: 저장된 이름을 지우고 예약 시트에서 예약자를 적는다
  await page.evaluate(() => localStorage.removeItem("me"));
  await page.reload({ waitUntil: "networkidle" });
  await page.getByRole("group", { name: "날짜" }).getByRole("button").nth(1).click();
  await page.getByRole("button", { name: `${room} ${from} 예약` }).click();
  await page.getByLabel("회의 이름 *").fill(title);
  if (await page.getByLabel("예약자 *").inputValue() !== "") throw new Error("fresh visitor should see an empty 예약자 field");
  await page.getByLabel("예약자 *").fill("오세린");
  await page.getByRole("button", { name: `${from}–${to} 예약` }).click();
  await page.getByText(title).waitFor();
  await noSideways("/rooms");
  await shot("rooms");
  // 결재함: 팀장 칸 → 재무 칸, 두 도장이 찍히면 처리됨으로
  await page.goto(base + "/admin#k=check-admin-token-0123456789", { waitUntil: "networkidle" });
  await page.getByPlaceholder("예: 박지훈").fill("최실장");
  await page.getByRole("button", { name: "팀장 승인" }).click();
  await page.getByText("이제 재무 차례예요").waitFor();
  await noSideways("/admin");
  await shot("admin-stamped");
  await page.getByRole("button", { name: "재무 승인" }).click();
  await page.getByText("승인했어요.").waitFor();
  await page.getByRole("button", { name: /처리됨/ }).click();
  await shot("admin");
}
