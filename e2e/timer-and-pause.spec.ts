import { expect, test, type Page } from '@playwright/test'

const guideText = '클릭하거나 아무 키나 눌러 계속'

/** 페이지를 열고 원문의 첫 글자를 확정해 넣어 타이머를 시작한다. 시계는 테스트가 돌린다. */
async function startTyping(page: Page) {
  await page.clock.install({ time: 0 })
  await page.goto('/')
  await expect(page.getByLabel('연습 입력')).toBeFocused()
  const first = page.locator('.char').first()
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Input.insertText', { text: (await first.textContent())! })
  await expect(first).toHaveAttribute('data-state', 'correct')
}

const metrics = (page: Page) => page.getByRole('region', { name: '상태 막대' })

test('페이지를 열면 숨긴 입력란에 포커스되고, 상태 막대에 지표가 보인다', async ({ page }) => {
  await page.goto('/')

  await expect(page.getByLabel('연습 입력')).toBeFocused()
  await expect(metrics(page).getByRole('term')).toHaveText(['타수', '정확도', '시간'])
})

test('5초 동안 치지 않으면 원문이 흐려지고 안내가 보이며, 아무 키나 누르면 이어 한다', async ({
  page,
}) => {
  await startTyping(page)

  await page.clock.runFor(6_000)

  await expect(page.getByText(guideText)).toBeVisible()
  await expect(page.locator('.source')).toHaveCSS('opacity', '0.3')
  await expect(metrics(page).getByRole('definition').nth(2)).toHaveText('0:00')

  await page.keyboard.press('Shift')

  await expect(page.getByText(guideText)).toHaveCount(0)
})

test('Esc는 일시정지 메뉴를 열고, 이어 하기로 돌아온다', async ({ page }) => {
  await startTyping(page)

  await page.keyboard.press('Escape')

  const menu = page.getByRole('group', { name: '일시정지 메뉴' })
  await expect(menu.getByRole('button')).toHaveText(['이어 하기', '처음부터 다시', '글 목록', '그만두기'])
  await expect(page.getByText(guideText)).toBeVisible()

  await menu.getByRole('button', { name: '이어 하기' }).click()

  await expect(menu).toHaveCount(0)
  await expect(page.getByLabel('연습 입력')).toBeFocused()
})

test('포커스를 잃으면 일시정지되고, 클릭하면 포커스가 돌아오며 이어 한다', async ({ page }) => {
  await startTyping(page)
  const input = page.getByLabel('연습 입력')

  await input.evaluate((el) => el.blur())

  await expect(page.getByText(guideText)).toBeVisible()
  await expect(page.getByRole('group', { name: '일시정지 메뉴' })).toHaveCount(0)

  await page.mouse.click(5, 5)

  await expect(page.getByText(guideText)).toHaveCount(0)
  await expect(input).toBeFocused()
})
