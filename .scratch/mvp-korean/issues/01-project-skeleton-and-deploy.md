# 01: 프로젝트 골격과 자동 배포

Status: 에이전트-준비

**What to build:** React + TypeScript + Vite 앱의 빈 페이지가 GitHub Pages에 배포된다. main에 push하면 GitHub Actions가 테스트를 돌리고 배포한다. Vitest와 Playwright가 설정되어 샘플 테스트가 하나씩 통과한다.

**Blocked by:** None (can start immediately)

- [ ] `npm run dev`로 빈 페이지가 뜬다
- [ ] Vitest 샘플 테스트와 Playwright(Chromium) 샘플 E2E가 통과한다
- [ ] main에 push하면 CI에서 테스트가 돌고, 통과하면 GitHub Pages에 배포된다
- [ ] 저장소가 git으로 초기화되어 있다 (현재는 git 저장소가 아님)

## Comments

### 2026-11-30 구현

- 확인함: `npm run dev` 빈 페이지, Vitest 샘플 1개와 Playwright(Chromium) 샘플 1개 통과, `main` 브랜치로 git 초기화.
- 확인 못 함: CI 테스트와 GitHub Pages 배포. 원격 저장소가 없어 push하지 않았다.
- 남은 일(사람): GitHub 저장소 생성 → Settings → Pages → Source를 "GitHub Actions"로 설정 → `main` push → Actions 실행 결과와 배포 URL 확인.

### 2026-11-30 첫 push

- 저장소: https://github.com/rlawjddnr0523/pilsa (공개)
- CI의 `test` 잡 통과. `deploy` 잡은 Pages가 설정되지 않은 상태에서 실패.

### 2026-11-30 배포 확인

- Pages Source를 GitHub Actions로 설정한 뒤 `test`, `deploy` 잡 모두 성공.
- https://rlawjddnr0523.github.io/pilsa/ 에서 빈 페이지가 콘솔 에러 없이 열림. 수용 기준 4개 모두 확인.
