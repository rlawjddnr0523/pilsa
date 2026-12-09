import { expect, test, type Page } from '@playwright/test'
import { startWithText } from './practice-text'
import { themeColor } from './theme-value'

// 키보드만으로 글 목록 서랍을 여는 길: Esc 메뉴의 "글 목록", 메뉴의 ←→·↑↓·Enter, 결과 화면의 Esc.

/** E2E에서 칠 고정 원문. */
const text = 'abc def'

const menu = (page: Page) => page.getByRole('group', { name: '일시정지 메뉴' })
const drawer = (page: Page) => page.getByRole('dialog', { name: '글 목록' })
const result = (page: Page) => page.getByRole('dialog', { name: '결과' })
const input = (page: Page) => page.getByLabel('연습 입력')

async function start(page: Page, lang?: string) {
  await startWithText(page, text, lang)
  await page.locator('.source').click()
  await expect(input(page)).toBeFocused()
}

for (const lang of ['ko', 'en', 'c']) {
  test(`${lang}: Esc 메뉴에서 ↓↓ Enter로 서랍을 열고, Esc로 닫으면 글 목록이 골라진 메뉴로 돌아온다`, async ({
    page,
  }) => {
    await start(page, lang)
    await page.keyboard.type('abc')

    await page.keyboard.press('Escape')
    const selected = menu(page).locator('[aria-current="true"]')
    await expect(selected).toHaveText('이어 하기')
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('ArrowDown')
    await expect(selected).toHaveText('글 목록')
    await page.keyboard.press('Enter')

    await expect(drawer(page)).toBeVisible()

    await page.keyboard.press('Escape')

    await expect(drawer(page)).toHaveCount(0)
    await expect(menu(page)).toBeVisible()
    await expect(selected).toHaveText('글 목록')
    await expect(input(page)).toBeFocused()
    // 판은 일시정지 그대로다.
    await expect(page.locator('.char[data-state="correct"]')).toHaveCount(3)
  })
}

test('골라진 항목은 2px 이상의 강조색 테두리로 보인다', async ({ page }) => {
  await start(page)
  await page.keyboard.press('Escape')
  const selected = menu(page).locator('[aria-current="true"]')

  await expect(selected).toHaveCSS('outline-style', 'solid')
  expect(parseFloat(await selected.evaluate((el) => getComputedStyle(el).outlineWidth))).toBeGreaterThanOrEqual(2)
  await expect(selected).toHaveCSS('outline-color', await themeColor(page, '--accent'))
})

test('메뉴의 ↑는 끝에서 반대쪽 끝으로 가고, Enter는 골라진 항목을 실행한다', async ({ page }) => {
  await start(page)
  await page.keyboard.type('ab')
  await page.keyboard.press('Escape')

  await page.keyboard.press('ArrowUp')
  await expect(menu(page).locator('[aria-current="true"]')).toHaveText('그만두기')
  await page.keyboard.press('Enter')

  await expect(result(page)).toContainText('부분 결과')
})

test('메뉴에서 →는 다음, ←는 이전 항목을 고르고, 안내는 ←→ 고르기 · Enter 실행이다', async ({ page }) => {
  await start(page)
  await page.keyboard.type('a')
  await page.keyboard.press('Escape')
  const selected = menu(page).locator('[aria-current="true"]')
  const hint = page.locator('.pause-menu-guide')
  await expect(hint).toHaveText(/←\s*→ 고르기 · Enter 실행/)
  await expect(hint.getByLabel('왼쪽')).toHaveText('←')
  await expect(hint.getByLabel('오른쪽')).toHaveText('→')

  await page.keyboard.press('ArrowRight')
  await expect(selected).toHaveText('처음부터 다시')
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('ArrowLeft')
  await expect(selected).toHaveText('그만두기')
  await page.keyboard.press('ArrowUp')
  await expect(selected).toHaveText('글 목록')
  await page.keyboard.press('ArrowDown')
  await expect(selected).toHaveText('그만두기')
})

test('결과 화면에서 Esc로 서랍을 열고 닫으면 결과 화면으로 돌아오고, 안내에 Esc 글 목록이 있다', async ({
  page,
}) => {
  await start(page, 'en')
  await page.keyboard.type(text)
  await expect(result(page)).toContainText('Esc 글 목록')

  await page.keyboard.press('Escape')
  await expect(drawer(page)).toBeVisible()
  await page.keyboard.press('Escape')

  await expect(drawer(page)).toHaveCount(0)
  await expect(result(page)).toBeVisible()
  await expect(result(page)).toBeFocused()
})

test('Esc 메뉴에서 연 서랍에서 글을 고르면 그 글로 새 판이 시작되고 바로 칠 수 있다', async ({
  page,
}) => {
  await start(page)
  await page.keyboard.type('a')
  await page.keyboard.press('Escape')
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')

  await drawer(page).getByRole('button', { name: '아무 글이나 시작' }).click()

  await expect(drawer(page)).toHaveCount(0)
  await expect(menu(page)).toHaveCount(0)
  await expect(input(page)).toBeFocused()
  await expect(page.locator('.char[data-state="correct"]')).toHaveCount(0)
})
