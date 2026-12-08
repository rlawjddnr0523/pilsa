# 07: 내장 Java 글 10편 짓기

Status: 에이전트-준비

**What to build:** pilsa를 위해 새로 지은 Java 글 10편을 내장 글로 넣고, CI에서 컴파일되는지 확인한다.

**Blocked by:** 01

- [ ] Java 글 10편이 `builtinJavaTexts`로 추가되고 언어 값이 `'java'`다. 목록에 연결하는 일은 이슈 08에서 한다
- [ ] 한 편은 컴파일되는 파일 하나이고 25~60줄이다
- [ ] 한 줄은 들여쓰기를 포함해 60자 이하이고, 이 한도는 C 글과 같은 곳에서 정한다
- [ ] 영문, 숫자, 기호만 쓰고 영어 주석은 몇 줄만 넣는다. 들여쓰기는 공백이다
- [ ] 각 글에 제목, 작가(`pilsa`), 출처, 저작권 근거가 붙어 있다
- [ ] 메타데이터, 줄 수, 줄 길이, 칠 수 있는 문자, 끝까지 100%로 쳐지는지를 테스트로 확인한다
- [ ] GitHub Actions의 PR 검사에서 10편 모두 컴파일되는지 확인하고, 컴파일되지 않으면 검사가 실패한다

## Comments

- 2026-12-04 · #06에서 (브랜치 `claude/vigilant-lalande-c7d29a`, `mvp-code` 병합 전)
  - 크기 한도(25~60줄, 한 줄 60자)는 `src/code-text-limits.ts`의 `codeTextLimits`를 쓴다.
  - `src/builtin-java-texts.test.ts`는 `src/builtin-code-text-checks.ts`의 `testBuiltinCodeTexts('java', builtinJavaTexts)`를 부르면 된다.
  - 이 검사가 더하는 규칙: 글은 10편, id는 `java-`로 시작, 들여쓰기는 공백 4칸 단위, 주석 표시(`//`, `/*`)가 있는 줄은 1~5개, 파일 끝 줄바꿈·첫 빈 줄·줄 끝 공백 없음. 여러 줄 `/** ... */`의 ` *` 줄은 들여쓰기 검사에 걸린다.
  - 컴파일 검사는 `src/builtin-java-texts.compile.test.ts`를 만든다. PR 검사의 `npm run test:compile`이 이 파일도 돌린다(`COMPILE_TEXTS=1`일 때만 실행). 선례는 `src/builtin-c-texts.compile.test.ts`다.
