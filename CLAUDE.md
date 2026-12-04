# pilsa

## 문서 우선 원칙

이 저장소에서는 문서가 기준이다. 문서는 `CLAUDE.md`, `GLOSSARY.md`, `docs/` 아래 모든 파일, `.scratch/` 아래 모든 파일(spec, 이슈, 진행 상황)을 말한다.

- **문서를 고치려면 반드시 사용자의 승인을 받는다.** 승인 없이는 오타 하나도 고치지 않는다. 고칠 부분과 이유를 먼저 보여주고, 사용자가 승인한 뒤에 고친다.
- **사용자의 요청과 문서가 다르면 문서가 우선한다.** 요청대로 바로 작업하지 않는다.
- 다를 때는 이 순서로 진행한다:
  1. 차이를 사용자에게 알리고, `grilling` 스킬로 요구사항을 검토한다
  2. 합의한 내용으로 문서 수정안을 보여주고 승인을 받아 문서를 고친다
  3. 고친 문서를 기준으로 작업한다
- 작업 중에 문서가 틀렸거나 빠진 부분을 발견해도 직접 고치지 않는다. 사용자에게 알리고 위 순서를 따른다.

**예외: 작업 상태 기록.** 아래 항목은 결정이 아니라 상태를 적는 일이므로 승인 없이 고친다.

- `.scratch/<기능>/progress.md`의 이슈 표 **상태** 칸, `사용자 대기`일 때의 **메모** 칸, **진행 기록**에 항목 추가
- 이슈 파일 맨 아래 `## Comments`에 내용 덧붙이기 (이미 있는 내용은 고치지 않는다)

`progress.md`라도 이슈 목록, 담당, 선후 관계, 진행 단계의 정의를 바꾸는 것은 예외가 아니다. 승인을 받는다.

## 배포

`main`에 푸시하면 GitHub Pages에 배포된다(`.github/workflows/deploy.yml`). `main`을 푸시하기 전에 배포된다고 알리고 확인받는다.

## Agent skills

### Issue tracker

이슈와 스펙은 `.scratch/<기능>/` 아래 로컬 마크다운 파일로 관리한다. See `docs/agents/issue-tracker.md`.

### Triage labels

기본 다섯 triage 역할을 한국어 라벨(`분류-필요`, `정보-필요`, `에이전트-준비`, `사람-작업`, `처리-안함`)로 쓴다. See `docs/agents/triage-labels.md`.

### Domain docs

single-context: 루트의 `GLOSSARY.md` + `docs/adr/`. See `docs/agents/domain.md`.

### Implement spec

`.scratch/`의 이슈를 구현하기 전이나 구현을 맡기기 전(`implement-spec` 포함)에 `docs/agents/implement-spec.md`를 읽는다.
