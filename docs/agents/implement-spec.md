# 이 저장소의 implement-spec 규칙

## 진행자

- 첫 이슈를 통합 브랜치에 병합하면 통합 브랜치를 푸시하고 `main` 대상 초안 PR을 연다. 이 스킬을 실행한 것이 그 푸시와 PR의 승인이다.
- 이후 병합마다 통합 브랜치를 푸시한다. 이슈는 통합 브랜치에 병합하면 `병합됨`으로 적고, 전체 리뷰와 PR의 CI(E2E 포함)를 통과하면 `완료`로 적는다. CI가 실패하면 원인 이슈를 `디버깅 중`으로 적는다.
- 구현 에이전트에게는 이 문서, 이슈 파일, 통합 브랜치 이름을 알려 준다.
- 구현 에이전트의 문서 수정을 제한할 때도, 뒤 이슈 파일의 `## Comments`에 덧붙이는 것은 막지 않는다.

## 구현 에이전트

서브에이전트든 이슈 하나를 맡은 세션이든 같다.

- 시작할 때 워크트리를 통합 브랜치 최신 끝으로 reset한다. 워크트리는 `main`에서 만들어질 수 있다.
- `node_modules`가 없으면 메인 저장소의 것을 링크한다: `ln -s <메인 저장소>/node_modules node_modules`
- E2E는 파일만 작성하고 세션에서 돌리지 않는다. 실행은 PR의 CI가 맡는다. 이슈의 E2E 수용 기준은 CI에서 확인한다.
- 문서(`CLAUDE.md`, `GLOSSARY.md`, `docs/`, `.scratch/`)와 어긋난 점은 보고에 적는다.
- 뒤 이슈가 알아야 할 것은 그 뒤 이슈 파일의 `## Comments`에 덧붙인다.
- 끝내기 전에 통합 브랜치 최신 끝을 자기 브랜치에 병합한다.

## 패키지를 더할 때

- 링크한 `node_modules`에는 설치하지 않는다. 링크만 지우고(`rm node_modules`, 끝에 `/`를 붙이지 않는다) 그 워크트리에 따로 설치한다.
- 설치 명령: `NODE_USE_SYSTEM_CA=0 npm install --cache "$TMPDIR/npm-cache" <패키지>`. 샌드박스에서는 `registry.npmjs.org` 접속 허용이 필요하다.
- 병합 뒤에 메인 저장소와 다른 워크트리에서 `npm install`이 필요하다고 보고에 적는다.

## 확인할 때

- 테스트 파일 하나만 돌릴 때는 `npm test -- <파일 경로>`를 쓴다. `npx vitest`는 `NODE_USE_SYSTEM_CA=0`이 빠져 인증서 오류 줄이 쏟아진다.
- Java 컴파일 검사에는 JDK 17 이상이 필요하다. `javac`를 찾지 못하면 `JAVAC=<javac 경로> npm run test:compile`로 돌린다. 설치된 JDK는 `~/Library/Java/JavaVirtualMachines`와 `/opt/homebrew/opt`에서 찾는다.
- 브라우저 도구로 Enter를 보낼 때는 `\n`을 입력하지 않고 `Return` 키를 누른다. `\n`은 공백으로 들어간다.
