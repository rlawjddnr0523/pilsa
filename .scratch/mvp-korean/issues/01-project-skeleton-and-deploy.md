# 01: 프로젝트 골격과 자동 배포

Status: 에이전트-준비

**What to build:** React + TypeScript + Vite 앱의 빈 페이지가 GitHub Pages에 배포된다. main에 push하면 GitHub Actions가 테스트를 돌리고 배포한다. Vitest와 Playwright가 설정되어 샘플 테스트가 하나씩 통과한다.

**Blocked by:** None (can start immediately)

- [ ] `npm run dev`로 빈 페이지가 뜬다
- [ ] Vitest 샘플 테스트와 Playwright(Chromium) 샘플 E2E가 통과한다
- [ ] main에 push하면 CI에서 테스트가 돌고, 통과하면 GitHub Pages에 배포된다
- [ ] 저장소가 git으로 초기화되어 있다 (현재는 git 저장소가 아님)
