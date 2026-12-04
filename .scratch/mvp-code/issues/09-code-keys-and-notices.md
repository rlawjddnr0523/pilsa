# 09: 코드 글의 키와 안내

Status: 에이전트-준비

**What to build:** 코드 글에서 Tab과 다시 시작의 동작을 바꾸고, 한/영 불일치와 Caps Lock 안내를 영어 글처럼 띄운다.

**Blocked by:** 02

- [ ] 코드 글에서 Tab은 아무 일도 하지 않고 포커스를 옮기지 않는다
- [ ] 치는 중의 Tab 다음 Enter는 다시 시작하지 않는다. Enter는 판 입력이다
- [ ] Esc 메뉴가 열린 상태와 결과 화면에서는 Tab 다음 Enter로 처음부터 다시 친다. 메뉴 버튼도 동작한다
- [ ] 자동완성은 없다
- [ ] 한/영 불일치와 Caps Lock 안내가 영어 글과 같게 동작한다 (CDP E2E 포함)
- [ ] 한국어와 영어 글의 Tab+Enter는 그대로다 (기존 테스트 통과)

## Comments

### 2026-12-04 · #02에서 넘기는 것

- 코드 글의 Tab+Enter는 지금 한국어처럼 치는 중에도 다시 시작한다(spec과 다름). `Practice.tsx`의 `takesEnter` 조건 `!tabPressed`와 문서 keydown 처리기의 `enter && afterTab`을 함께 고친다.
- `Practice.test.tsx`의 "Tab 다음 Enter는 한국어 글처럼 처음부터 다시 한다"(코드 글)는 이 이슈에서 바꿀 동작을 고정하고 있다.
- Safari의 한글 입력 상태에서 조합을 확정하는 Enter(keyCode 229)는 판 입력으로 받지 않는다. 실제 Safari에서는 확인하지 않았다.

### 2026-12-04 · #08에서 넘기는 것

- 코드 내장 글이 목록과 무작위에 연결됐다. 코드 글 결과 화면의 Enter는 같은 코드 언어의 다음 무작위 글을 시작한다. 그래서 `e2e/type-code.spec.ts`의 "판을 끝낸 Enter는 다음 글로 넘어가지 않는다"는 같은 원문의 결과 화면이 남는지로 확인하게 바꿨다.
