# Issue tracker: Local Markdown

Issues and specs for this repo live as markdown files in `.scratch/`.

## Conventions

- One feature per directory: `.scratch/<feature-slug>/`
- The spec is `.scratch/<feature-slug>/spec.md`
- Implementation issues are one file per ticket at `.scratch/<feature-slug>/issues/<NN>-<slug>.md`, numbered from `01`, never a single combined tickets file
- Triage state is recorded as a `Status:` line near the top of each issue file (see `triage-labels.md` for the role strings)
- Comments and conversation history append to the bottom of the file under a `## Comments` heading
- Work state is tracked in `.scratch/<feature-slug>/progress.md`, which defines the states (`선행 대기`, `작업 가능`, `작업 중`, `테스트 중`, `병합됨`, `리뷰 중`, `디버깅 중`, `사용자 대기`, `완료`). Whenever an issue's state changes, update its row and add a line to the 진행 기록 log
- `병합됨`: 통합 브랜치에 병합됐고 전체 리뷰를 기다린다. 선행 이슈가 `병합됨`이면 다음 이슈를 시작할 수 있다. 리뷰와 PR의 CI(E2E 포함)를 통과하면 `완료`다

## When a skill says "publish to the issue tracker"

Create a new file under `.scratch/<feature-slug>/` (creating the directory if needed).

이슈에 새 도메인 개념이 생기면, 이슈를 만들 때 GLOSSARY의 용어와 _Code_ 이름을 함께 정해 사용자 승인을 받고 등록한다.

## When a skill says "fetch the relevant ticket"

Read the file at the referenced path. The user will normally pass the path or the issue number directly.

## Wayfinding operations

Used by `/wayfinder`. The **map** is a file with one **child** file per ticket.

- **Map**: `.scratch/<effort>/map.md` (the Notes / Decisions-so-far / Fog body).
- **Child ticket**: `.scratch/<effort>/issues/NN-<slug>.md`, numbered from `01`, with the question in the body. A `Type:` line records the ticket type (`research`/`prototype`/`grilling`/`task`); a `Status:` line records `claimed`/`resolved`.
- **Blocking**: a `Blocked by: NN, NN` line near the top. A ticket is unblocked when every file it lists is `resolved`.
- **Frontier**: scan `.scratch/<effort>/issues/` for files that are open, unblocked, and unclaimed; first by number wins.
- **Claim**: set `Status: claimed` and save before any work.
- **Resolve**: append the answer under an `## Answer` heading, set `Status: resolved`, then append a context pointer (gist + link) to the map's Decisions-so-far in `map.md`.
