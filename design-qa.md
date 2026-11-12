# design-qa — approvals v3 (2026-11-09, Wave 7)

브리프: `templates/REBUILD-BRIEF-2026-11-09.md` § Wave 7 · approvals (Lovable `conduit-approvals`).

| 기준 | 결정 | 증거 |
|---|---|---|
| Lovable UI 위에 다시 짓되 기능은 남긴다 | 페이지·컴포넌트·스타일을 conduit 에서 옮기고, worker·schema·seed·API 단언 27개·결재선 로직·`me.ts`·`admin.ts` 는 그대로 | `docs/check-report.json` |
| `expense-claims` 와 분명히 달라야 한다 | 그쪽: 밝은 바탕·파랑·Geist·영수증 금액. 이쪽: 검정 점 격자·에메랄드·모서리 0·Inter, 결재선 + 붉은 도장, 회의실 격자 | `desktop-first.jpg` |
| 첫 화면 = 작동 화면 | 숫자 카드 4장 + 견본 7건 목록 + 재무 대기 서류 | `desktop-first.jpg`, `iphone16pro-home.jpg` |
| 시그니처 보존 | 결재선·도장·레일 그대로, 어두운 바탕에 맞게 multiply 를 빼고 표면색 테두리 | `desktop-admin-stamped.jpg` |
| 폰 옆 넘침 없음 | 하네스 검사 + 흐름 중 `scrollWidth ≤ 402/375` 직접 측정 5곳 | `test/checks.mjs` `noSideways` |

1차 캡처에서 고친 것: 들어오는 애니메이션이 투명에서 시작해 캡처(폰 `/new`, 사이드바 메뉴)에서 글이 비어 보였다 →
위치만 움직이도록 바꾸고 사이드바 slide-in 은 뺐다.
