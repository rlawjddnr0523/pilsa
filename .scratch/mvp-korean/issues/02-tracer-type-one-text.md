# 02: 내장 글 하나를 끝까지 치기 (트레이서)

Status: 에이전트-준비

**What to build:** 페이지를 열면 임시 내장 글 하나가 덮어쓰기형으로 보인다. 사용자가 OS 한글 입력기로 치면, 확정된 글자마다 원문 글자가 맞음/틀림 색으로 바뀌고 커서가 넘어간다. 끝까지 치면 타수와 정확도만 담은 간단한 결과가 보인다. 이 티켓에서 입력 어댑터, 판 엔진, 한글 모듈의 뼈대를 만든다. 조합 중 글자 판정, 줄 나눔, 일시정지는 이후 티켓에서 다룬다.

**Blocked by:** 01

- [ ] 숨긴 입력란에는 조합 중 글자만 남고, 글자가 확정되면 비워진다
- [ ] 입력 어댑터가 Chrome 순서와 Safari 순서의 조합 이벤트를 같은 입력 이벤트로 바꾼다 (Testing Library 테스트)
- [ ] 판 엔진은 원문과 입력 이벤트를 받아 판 상태를 돌려주는 순수 모듈이고, Vitest로 테스트된다
- [ ] 한글 모듈이 음절 ↔ 자모 분해와 두벌식 타수 계산을 한다 (예: '닭'=4타, 'ㄲ'=1타, 'ㅘ'=2타, 공백=1타)
- [ ] 타수는 맞게 친 글자만 세고, 정확도는 맞은 글자 ÷ 친 글자로 계산한다
- [ ] 연습용 입력란에서는 붙여넣기가 막힌다
- [ ] Cmd/Ctrl/Alt가 눌린 키는 브라우저에 넘어간다
- [ ] Playwright CDP `Input.imeSetComposition`으로 한 문장을 치는 E2E가 통과한다

## Comments

### 2026-11-30 구현

- 만든 것
  - 한글 모듈: `src/hangul.ts`. `toJamo`, `toSyllable`, `countKeystrokes`.
  - 판 엔진: `src/attempt.ts`. `startAttempt`, `applyInput`, `resultOf`. 시각은 입력마다 `at`으로 받는다.
  - 입력 어댑터: `src/input-adapter.ts`.
  - 화면: `src/Practice.tsx`.
  - 임시 내장 글: `src/placeholder-source.ts`. 윤동주 「서시」 앞 네 줄.
- 확인함: 수용 기준 8개. 단위 테스트 37개와 E2E 4개가 통과했다.
  - 실제 Chromium에 CDP로 조합을 보내 확정 순서를 기록했다. 순서는 compositionupdate(확정 글자) → input(isComposing: true) → compositionend였고, 어댑터 테스트의 Chrome 순서와 같다.
- 확인 못 함: Safari 순서. 테스트의 Safari 순서는 WebKit `Editor::setComposition`의 동작을 따랐다. compositionend를 먼저 보내고, 그 뒤 확정 글자를 `insertFromComposition`으로 넣는다는 가정이다.
  - Safari가 이 input을 `insertText`로 보낸다면 글자가 두 번 확정된다. 실제 Safari에서 한 번 쳐 보면 확인할 수 있다.
- 알아 둘 것
  - 도깨비불이 풀릴 때(한 → 하) Chrome은 확정 직전에 `compose('하')`를 한 번 더 보낸다. 곧바로 같은 글자가 확정되므로 판 상태는 Safari와 같다. 이벤트 열까지 같게 하려면 조합 갱신을 늦춰 보내야 해서 그렇게 하지 않았다. 03에서 조합 중 글자를 그릴 때 참고할 것.
  - E2E 타이핑 도우미는 받침 없는 음절의 도깨비불은 거치지만, 겹받침의 중간 단계('닭'을 칠 때의 '달')는 거치지 않는다.
  - 어댑터는 아직 어떤 키도 가로채지 않는다. 그래서 수정자 키 테스트는 04, 07에서 키 처리를 붙일 때를 위한 회귀 방지용이다.
- 열린 질문(문서에 없음): macOS에서 Option+r('®')처럼 Alt로 만든 글자가 있다. 지금은 브라우저가 입력란에 넣고, 어댑터는 이를 판 입력(대개 오타)으로 받는다. 판 입력으로 볼지 사용자 결정이 필요하다.
- 참고: 샌드박스가 로컬 포트 바인딩을 막아 E2E는 샌드박스 밖에서 돌렸다.
