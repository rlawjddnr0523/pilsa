import { defineConfig, devices } from '@playwright/test'

// 작업 트리 여러 개에서 함께 돌릴 때는 E2E_PORT로 포트를 나눈다.
const port = Number(process.env.E2E_PORT ?? 4173)
const url = `http://localhost:${port}`

export default defineConfig({
  testDir: 'e2e',
  forbidOnly: !!process.env.CI,
  use: { baseURL: url },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  // 배포되는 것과 같은 빌드 결과물을 검사한다.
  webServer: {
    command: `npm run build && npm run preview -- --port ${port} --strictPort`,
    url,
    reuseExistingServer: false,
  },
})
