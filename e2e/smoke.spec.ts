import { expect, test } from '@playwright/test'

test('페이지가 열리고 앱이 마운트된다', async ({ page }) => {
  await page.goto('/')

  await expect(page).toHaveTitle('타자 연습')
  await expect(page.getByRole('main')).toBeAttached()
})
