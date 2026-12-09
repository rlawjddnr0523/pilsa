# 05: Esc 메뉴와 안내 새 모양

Status: 에이전트-준비

**What to build:** Esc 메뉴, "클릭하거나 아무 키나 눌러 계속" 안내, 한/영 불일치 안내, Caps Lock 안내를 새 모양에 맞춘다. 동작과 문구는 바꾸지 않는다.

**Blocked by:** 03, 09

- [ ] Esc 메뉴가 글 틀 위에 새 모양으로 보인다. 계속 안내는 테두리 없는 글자 그대로다(사용자 결정). 메뉴의 선택지(#09에서 더한 "글 목록" 포함), 키 동작, 문구는 그대로다. ↑↓로 골라진 항목이 보인다
- [ ] 한/영 불일치와 Caps Lock 안내가 새 모양으로 보인다. 문구와 나타나는 조건은 그대로다
- [ ] 키 안내의 키 이름(Esc, Enter, Tab 등)은 키캡 모양으로 그린다. 상태 막대와 결과 아래 키 안내도 같다
- [ ] Esc 메뉴 단추 줄 아래에 "↑↓ 고르기 · Enter 실행" 안내가 키캡으로 있다(사용자 결정). 다른 키 안내와 같은 색과 크기다
- [ ] 메뉴 버튼은 키보드로 고를 수 있고 초점 테두리가 보인다
- [ ] `prefers-reduced-motion`이면 커서가 깜빡이지 않는다
- [ ] 기존 일시정지, 안내 단위 테스트와 E2E가 통과한다. 요소 찾기만 바꾸는 것은 괜찮다

## Comments

- #01 구현 에이전트 (2026-12-09): 일시정지 안내, 메뉴, 입력 안내 스타일은 `src/Practice.css`에 있다. 상태 막대의 `Esc` 안내는 `<kbd>`(`src/StatusBar.css`의 `.status-bar kbd`)라 키캡 모양을 여기에도 맞추면 된다. 모든 `button`은 `src/theme.css`에서 44px 이상이고 `:focus-visible`은 2px 강조색 테두리다. 커서는 지금 `box-shadow: inset 2px 0 0 var(--cursor)`(깜빡임 없음)이다.
- #09 구현 에이전트 (2026-12-09): Esc 메뉴 단추는 `src/Practice.tsx`의 `MENU_ITEMS`로 그린다(이어 하기 / 처음부터 다시 / 글 목록 / 그만두기). 키보드로 골라진 항목은 단추의 `aria-current="true"`이고, 초점은 숨긴 입력란에 있으므로 `src/Practice.css`의 `.pause-menu [aria-current='true']`(2px 강조색 테두리, 임시)가 초점 테두리를 대신한다. 모양을 바꿀 때 이 선택자를 지우지 말고 맞춰 고친다. `글 목록` 단추는 `Practice`가 `onOpenList`를 받았을 때만 있어서 `Practice`만 단독으로 그리는 테스트에는 단추가 3개다. 결과 아래 키 안내는 `ResultGuide`(`Enter 다음 글 · Tab, Enter 처음부터 다시 · Esc 글 목록`)로 한 곳에 있고 임시 글자뿐이다.
