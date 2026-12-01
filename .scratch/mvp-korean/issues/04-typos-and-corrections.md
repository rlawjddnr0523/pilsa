# 04: 오타 표시, 지우기, 고친 오타

Status: 에이전트-준비

**What to build:** 틀린 글자는 원문 글자가 빨갛게 되고, 실제로 친 글자가 그 위에 작게 보인다. Backspace는 제한 없이 되돌아가고, Option+Backspace(macOS)와 Ctrl+Backspace(Windows)는 직전 단어를 지운다. 고친 오타 수가 판 상태에 쌓인다.

**Blocked by:** 02

- [ ] 틀린 글자 위에 실제로 친 글자가 작게 표시되고, 줄 간격이 이를 담을 만큼 넉넉하다
- [ ] 조합 중이 아닐 때 Backspace는 직전 확정 글자를 지우고, 처음 글자까지 되돌아갈 수 있다
- [ ] 조합 중일 때의 Backspace는 OS 입력기에 맡긴다
- [ ] 단어 지우기는 직전 공백 이후를 지운다
- [ ] 틀렸다가 지운 글자는 '고친 오타'로 센다 (단어 지우기로 지운 범위 포함)
- [ ] 판 상태에 (목표 자모 → 실제 자모) 오타 쌍이 기록된다

## Comments

### 2026-12-01 구현

- 만든 것
  - 판 엔진 `src/attempt.ts`
    - 입력 이벤트 `'delete'`(지우기)와 `'deleteWord'`(단어 지우기)를 추가했다.
    - 글자마다 실제로 친 글자(`typed`)를 둔다.
    - 판 상태에 `fixedTypoCount`와 `typoPairs`(`TypoPair`: `expectedJamo`, `typedJamo`)를 추가했다.
  - 입력 어댑터 `src/input-adapter.ts`
    - 조합 중이 아닐 때 Backspace는 `'delete'`, Option/Ctrl+Backspace는 `'deleteWord'`로 바꾼다.
    - 조합 중이면(`isComposing`이거나 Safari의 keyCode 229) OS 입력기에 맡긴다.
    - Cmd+Backspace는 브라우저에 넘긴다.
  - 화면 `src/Practice.tsx`와 `src/app.css`: 틀린 글자 위에 실제로 친 글자를 작게 빨갛게 그린다(`.typed`).
- 사용자와 정한 것(spec과 GLOSSARY에 반영함)
  - 오타 쌍은 초·중·종성 자리별로 틀린 자리마다 하나씩 만든다. 빈 자리는 `''`다.
    - 한글 음절이 아닌 글자는 한 자리로 보고, 겹모음과 겹받침은 한 자모로 본다('과'→'고'는 ㅘ→ㅗ).
  - 지운 오타의 쌍도 남는다.
  - 고친 오타는 지우는 순간에 센다. 다시 맞게 쳤는지와 상관없다.
  - 단어 지우기는 원문을 기준으로 직전 공백을 찾는다. 커서 바로 앞이 공백이면 그 공백과 앞 단어를 함께 지운다.
  - macOS의 Ctrl+Backspace도 단어 지우기로 받는다.
- 확인함
  - 수용 기준 6개. 단위 테스트 75개와 E2E 7개가 통과했다.
  - 스크린샷으로 실제로 친 글자가 윗줄과 겹치지 않음을 확인했다.
- 알아 둘 것
  - 마지막 글자를 확정하면 판이 바로 끝나서, 마지막 글자의 오타는 지울 수 없다. 이는 #02부터 있던 동작이다.
  - 실제로 친 글자가 공백이면 위에 아무것도 보이지 않는다.
  - 확인 못 함: Safari에서 조합 중 Backspace의 keydown이 keyCode 229로 오는지.

