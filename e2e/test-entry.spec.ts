import { expect, test } from '@playwright/test'
import { startWithText } from './practice-text'

test('화면에 글 붙여넣기 버튼이 없다', async ({ page }) => {
  await page.goto('/')

  await expect(page.getByRole('button', { name: '글 목록' })).toBeVisible()
  await expect(page.getByRole('button', { name: '글 붙여넣기' })).toHaveCount(0)
})

test('시작 통로로 고정 원문을 주면 그 글로 판이 바로 시작된다', async ({ page }) => {
  await startWithText(page, '가나 다라', 'ko')

  await expect(page.locator('.source')).toHaveText('가나 다라')
  await expect(page.getByLabel('연습 입력')).toBeFocused()
})
