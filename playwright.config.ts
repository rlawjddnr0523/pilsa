import { defineConfig, devices } from '@playwright/test'

const port = 4173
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
