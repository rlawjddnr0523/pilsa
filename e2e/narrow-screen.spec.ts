import { expect, test, type Page } from '@playwright/test'
import { practiceText, startWithText } from './practice-text'

const NARROW = { width: 360, height: 700 }

/** 페이지 전체가 옆으로 밀리지 않는다. 글 틀 안쪽의 가로 스크롤은 이 값에 들어가지 않는다. */
async function expectNoPageScroll(page: Page) {
  const { scrollWidth, innerWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }))
  expect(scrollWidth).toBeLessThanOrEqual(innerWidth)
}

/** 나타나는 움직임(결과 창, 서랍)이 끝나 크기와 자리를 잴 수 있을 때까지 기다린다. */
async function settled(page: Page) {
  await page.evaluate(async () => {
    await document.fonts.ready
    await Promise.all(document.getAnimations().map((animation) => animation.finished))
  })
}

const longCode = `int total = ${Array.from({ length: 12 }, (_, i) => `value_number_${i}`).join(' + ')};\nreturn total;`

for (const [name, text, lang] of [
  ['한국어', practiceText, 'ko'],
  ['영어', 'The quick brown fox jumps over the lazy dog and keeps running far away.', 'en'],
  ['코드(긴 줄)', longCode, 'c'],
] as const) {
  test(`360px에서 ${name} 연습 화면에 가로 스크롤이 없다`, async ({ page }) => {
    await page.setViewportSize(NARROW)
    await startWithText(page, text, lang)

    await expect(page.locator('.sheet')).toBeVisible()
    await expectNoPageScroll(page)
    // 글 틀은 화면 안에 들어 있다.
    const box = (await page.locator('.sheet').boundingBox())!
    expect(box.x).toBeGreaterThanOrEqual(0)
    expect(box.x + box.width).toBeLessThanOrEqual(NARROW.width)
    // 상태 막대와 키 안내(Esc 일시정지)는 좁은 화면에서도 그대로 있다.
    await expect(page.getByRole('region', { name: '상태 막대' })).toContainText('Esc')
  })
}

test('360px에서 위쪽 막대는 이름과 버튼 글자를 숨기고, 아이콘만 있는 글 목록 버튼은 이름이 있다', async ({
  page,
}) => {
  await page.setViewportSize(NARROW)
  await startWithText(page, 'int x;', 'c')
  const banner = page.getByRole('banner')

  await expect(banner.getByText('pilsa')).toBeHidden()
  const listButton = banner.getByRole('button', { name: '글 목록' })
  await expect(listButton.locator('.top-bar-button-text')).toBeHidden()
  await expect(listButton.locator('svg')).toBeVisible()
  // 막대 안의 모든 것이 한 줄에 들어 있고 화면 밖으로 나가지 않는다.
  const bannerBox = (await banner.boundingBox())!
  expect(bannerBox.height).toBeLessThan(70)
  for (const control of [listButton, banner.getByRole('button', { name: /테마로 바꾸기/ })]) {
    const box = (await control.boundingBox())!
    expect(box.x).toBeGreaterThanOrEqual(0)
    expect(box.x + box.width).toBeLessThanOrEqual(NARROW.width)
    expect(box.width).toBeGreaterThanOrEqual(44)
  }
  await expect(banner.getByRole('group', { name: '지금 글' })).toBeVisible()
})

test('640px 이하에서는 여백과 연습 글 크기가 줄고, 넓은 화면에서는 그대로다', async ({ page }) => {
  const measure = async () => ({
    padding: await page.locator('main').evaluate((el) => parseFloat(getComputedStyle(el).paddingLeft)),
    font: await page.locator('.source').evaluate((el) => parseFloat(getComputedStyle(el).fontSize)),
  })
  await startWithText(page, 'The quick brown fox.', 'en')
  await page.setViewportSize({ width: 1024, height: 700 })
  const wide = await measure()
  await page.setViewportSize({ width: 640, height: 700 })
  const narrow = await measure()

  expect(narrow.padding).toBeLessThan(wide.padding)
  expect(narrow.font).toBeLessThan(wide.font)
})

test('640px 넘는 폭에서는 위쪽 막대 이름과 글 목록 글자가 그대로 보인다', async ({ page }) => {
  await page.setViewportSize({ width: 641, height: 700 })
  await startWithText(page, 'int x;', 'c')

  await expect(page.getByRole('banner').getByText('pilsa')).toBeVisible()
  await expect(page.getByRole('banner').locator('.top-bar-button-text')).toBeVisible()
})

test('360px에서 글 목록 서랍은 화면 폭의 거의 전부를 덮고 가로 스크롤이 없다', async ({ page }) => {
  await page.setViewportSize(NARROW)
  await startWithText(page, 'int x;', 'c')

  await page.getByRole('banner').getByRole('button', { name: '글 목록' }).click()
  const drawer = page.getByRole('dialog', { name: '글 목록' })
  await expect(drawer).toBeVisible()

  // 서랍은 오른쪽에서 밀려 나오므로 움직임이 끝난 뒤에 잰다.
  await page
    .locator('.text-drawer')
    .evaluate((el) => Promise.all(el.getAnimations().map((animation) => animation.finished)))
  const box = (await page.locator('.text-drawer').boundingBox())!
  expect(box.width).toBeGreaterThanOrEqual(NARROW.width * 0.9)
  expect(box.x + box.width).toBeCloseTo(NARROW.width, 0)
  await expectNoPageScroll(page)
  // 키 안내는 서랍 아래에 남아 있다.
  await expect(drawer.locator('.text-drawer-guide')).toBeVisible()
  await expectNoPageScroll(page)
})

for (const [name, text, lang, typed] of [
  ['영어', 'The quick brown fox.', 'en', 'x'],
  ['코드', longCode, 'c', 'a'],
] as const) {
  test(`360px에서 ${name} 결과 화면은 두 칸이 위아래로 쌓이고 가로 스크롤이 없다`, async ({
    page,
  }) => {
    await page.setViewportSize(NARROW)
    await startWithText(page, text, lang)
    await page.locator('.source').click()
    await expect(page.getByLabel('연습 입력')).toBeFocused()
    await page.keyboard.type(typed)
    await page.keyboard.press('Escape')
    await page.getByRole('button', { name: '그만두기' }).click()

    const result = page.getByRole('dialog', { name: '결과' })
    await expect(result).toBeVisible()
    await settled(page)
    await expectNoPageScroll(page)

    // 결과 창은 화면 폭의 거의 전부를 쓰되 화면 밖으로 나가지 않는다.
    const box = (await result.boundingBox())!
    expect(box.x).toBeGreaterThanOrEqual(0)
    expect(box.x + box.width).toBeLessThanOrEqual(NARROW.width)
    expect(box.width).toBeGreaterThanOrEqual(NARROW.width * 0.9)

    const columns = result.locator('.result-columns > *')
    await expect(columns).toHaveCount(2)
    const first = (await columns.nth(0).boundingBox())!
    const second = (await columns.nth(1).boundingBox())!
    expect(second.y).toBeGreaterThanOrEqual(first.y + first.height - 1)
    expect(second.x + second.width).toBeLessThanOrEqual(NARROW.width)
  })
}

test('코드의 긴 줄은 글 틀 안에서 접히거나 밀리고, 페이지 전체는 밀리지 않는다', async ({ page }) => {
  await page.setViewportSize(NARROW)
  await startWithText(page, `${'x'.repeat(120)};`, 'c')

  await expectNoPageScroll(page)
  const sheet = (await page.locator('.sheet').boundingBox())!
  expect(sheet.x + sheet.width).toBeLessThanOrEqual(NARROW.width)
})

test('화면이 낮아 결과 창이 더 길면 창 안에서 스크롤하고 페이지는 밀리지 않는다', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 360 })
  await startWithText(page, 'The quick brown fox.', 'en')
  await page.locator('.source').click()
  await expect(page.getByLabel('연습 입력')).toBeFocused()
  await page.keyboard.type('x')
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: '그만두기' }).click()

  const result = page.getByRole('dialog', { name: '결과' })
  await expect(result).toBeVisible()
  await settled(page)

  const { scrollHeight, clientHeight, overflowY } = await result.evaluate((el) => ({
    scrollHeight: el.scrollHeight,
    clientHeight: el.clientHeight,
    overflowY: getComputedStyle(el).overflowY,
  }))
  expect(scrollHeight).toBeGreaterThan(clientHeight)
  expect(overflowY).toBe('auto')
  const box = (await result.boundingBox())!
  expect(box.y + box.height).toBeLessThanOrEqual(360)
  await expectNoPageScroll(page)
})
