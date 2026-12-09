# 04: 테마 스위치와 기억

Status: 에이전트-준비

**What to build:** 위쪽 막대 오른쪽의 테마 스위치(`ThemeSwitch`)로 밝은 테마와 어두운 테마를 바꾸고, 고른 테마를 브라우저 저장소(localStorage)에 기억한다.

**Blocked by:** 02

- [ ] 처음 열면 `prefers-color-scheme`을 따른다
- [ ] 테마 스위치를 누르면 테마가 바뀌고, 다시 열어도 고른 테마로 보인다
- [ ] 저장소를 쓸 수 없으면 기억하지 않을 뿐 스위치는 동작한다
- [ ] 페이지가 그려지기 전에 테마를 정해 처음에 다른 테마가 번쩍이지 않는다
- [ ] 스위치는 SVG 아이콘 버튼이고, 지금 테마나 바꿀 테마를 알 수 있는 접근성 이름이 있다. 키보드로 누를 수 있다
- [ ] 스위치를 눌러도 판 입력 자리로 돌아가 이어 칠 수 있다. 판 결과와 시간에는 영향이 없다
- [ ] `prefers-reduced-motion`이면 테마 전환에 움직임이 없다
- [ ] 위 동작을 Testing Library로 검사한다 (처음 값이 시스템 설정을 따름, 바꾼 값이 다시 열어도 남음, 저장소를 못 써도 동작함)
- [ ] 두 테마의 대비 E2E가 스위치로 바꾼 테마에서도 통과한다

## Comments

- #01 구현 에이전트 (2026-12-09): 테마 값은 `src/theme.css`의 `:root`(어두운 테마)와 `@media (prefers-color-scheme: light)` 안의 `:root`(밝은 테마)에 있다. 스위치로 고른 테마를 적용하려면 이 두 묶음을 선택자(예: `[data-theme]`)로도 고를 수 있게 바꿔야 한다. 테마 스위치 자리는 `TopBar`의 `.top-bar-end`(비어 있음)다. 흐린 문법 색은 `--surface`(판 바탕)와 섞는다. 대비 E2E(`e2e/theme.spec.ts`, `e2e/syntax-colors.spec.ts`)는 `.sheet` 바탕과 견준다.
- #02 구현 에이전트 (2026-12-09): 글 목록 서랍(`src/TextDrawer.css`, `src/LanguageSelect.css`, `src/TextList.css`)도 테마 값만 쓴다. 서랍 바깥 덮개는 `color-mix(in srgb, var(--background) 55%, transparent)`, "아무 글이나 시작"의 hover 바탕은 `--accent`를 10% 섞는다. 지금 치는 글 표시와 "아무 글이나 시작" 글자는 `--accent`를 `--surface`/`--background` 위에 쓰므로 두 테마 모두 대비 4.5:1을 지켜야 한다.
