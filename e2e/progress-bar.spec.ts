import { expect, test, type Page } from '@playwright/test'
import { startWithText } from './practice-text'
import { chooseTheme, themeColor } from './theme-value'

// 진행 막대: 글 틀과 상태 막대 사이 얇은 막대와 상태 막대의 "진행 N%".

const text = 'abcd'
const bar = (page: Page) => page.getByRole('progressbar', { name: '진행' })

/** 페이지를 열고 연습 글을 눌러 입력란에 초점을 준다. */
async function open(page: Page) {
  await startWithText(page, text, 'en')
  await page.locator('.source').click()
  await expect(page.getByLabel('연습 입력')).toBeFocused()
}

test('치는 만큼 막대가 차고 상태 막대에 진행이 적힌다', async ({ page }) => {
  await open(page)
  await expect(bar(page)).toHaveAttribute('aria-valuenow', '0')

  await page.keyboard.type('ab')

  await expect(bar(page)).toHaveAttribute('aria-valuenow', '50')
  await expect(page.getByRole('region', { name: '상태 막대' })).toContainText('진행 50%')
})

test('다 치면 결과 화면에서도 100%로 남는다', async ({ page }) => {
  await open(page)

  await page.keyboard.type(text)

  await expect(page.getByRole('region', { name: '결과' })).toBeVisible()
  await expect(bar(page)).toHaveAttribute('aria-valuenow', '100')
})

for (const theme of ['dark', 'light'] as const) {
  test(`${theme} 테마에서 채운 막대 색이 글 틀 면과 구분된다`, async ({ page }) => {
    await open(page)
    await chooseTheme(page, theme)
    await page.keyboard.type('ab')

    const fill = await bar(page).locator('.progress-bar-fill').evaluate(
      (el) => getComputedStyle(el).backgroundColor,
    )
    expect(fill).toBe(await themeColor(page, '--accent'))
  })
}

test('360px 폭에서 상태 막대가 넘치지 않는다', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 700 })
  await open(page)
  await page.keyboard.type('abc')

  const { scrollWidth, clientWidth } = await page
    .getByRole('region', { name: '상태 막대' })
    .evaluate((el) => ({ scrollWidth: el.scrollWidth, clientWidth: el.clientWidth }))
  expect(scrollWidth).toBeLessThanOrEqual(clientWidth)
})
