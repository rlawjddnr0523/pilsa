import { expect, test, type Page } from '@playwright/test'
import { startWithText } from './practice-text'
import { themeColor } from './theme-value'

// 손가락 화면(pointer: coarse) 버튼과 코드 글 안내.
// Playwright의 hasTouch가 터치 입력 장치를 흉내 내어 pointer: coarse가 된다.

const NARROW = { width: 360, height: 700 }
const text = 'abc def'
const CODE_NOTICE = '코드 연습은 실제 키보드에서 하세요'

const statusBar = (page: Page) => page.getByRole('region', { name: '상태 막대' })
const menu = (page: Page) => page.getByRole('group', { name: '일시정지 메뉴' })
const result = (page: Page) => page.getByRole('dialog', { name: '결과' })
const drawer = (page: Page) => page.getByRole('dialog', { name: '글 목록' })
const correctChars = (page: Page) => page.locator('.char[data-state="correct"]')

/**
 * 페이지를 열고 연습 글을 눌러 입력란에 초점을 준다. 이 단계가 없으면 키보드 입력이 입력란에 닿지 않는다.
 * 손가락 화면에서는 tap, 터치 없는 화면에서는 click으로 누른다.
 */
async function open(page: Page, source: string, lang: string, touch: boolean) {
  await startWithText(page, source, lang)
  const practice = page.locator('.source')
  if (touch) await practice.tap()
  else await practice.click()
  await expect(page.getByLabel('연습 입력')).toBeFocused()
}

async function expectNoPageScroll(page: Page) {
  const { scrollWidth, innerWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }))
  expect(scrollWidth).toBeLessThanOrEqual(innerWidth)
}

/** 글 틀 안에 들어 있다. 위아래 여백은 1px까지 봐 준다. */
async function expectInside(inner: ReturnType<Page['locator']>, outer: ReturnType<Page['locator']>) {
  const a = (await inner.boundingBox())!
  const b = (await outer.boundingBox())!
  expect(a.x).toBeGreaterThanOrEqual(b.x - 1)
  expect(a.x + a.width).toBeLessThanOrEqual(b.x + b.width + 1)
  expect(a.y).toBeGreaterThanOrEqual(b.y - 1)
  expect(a.y + a.height).toBeLessThanOrEqual(b.y + b.height + 1)
}

test.describe('손가락 화면', () => {
  test.use({ hasTouch: true, viewport: NARROW })

  test('치는 중에는 Esc 안내 대신 일시정지와 처음부터 버튼이 보이고, 44px 이상이다', async ({
    page,
  }) => {
    await open(page, text, 'en', true)

    await expect(statusBar(page).getByText('Esc')).toHaveCount(0)
    for (const name of ['일시정지', '처음부터']) {
      const button = statusBar(page).getByRole('button', { name })
      await expect(button).toBeVisible()
      const box = (await button.boundingBox())!
      expect(box.width).toBeGreaterThanOrEqual(44)
      expect(box.height).toBeGreaterThanOrEqual(44)
    }
    await expectNoPageScroll(page)
    await expectInside(statusBar(page).getByRole('button', { name: '처음부터' }), page.locator('.sheet'))
  })

  test('일시정지 버튼은 Esc처럼 메뉴를 열고, 메뉴 아래 키 안내는 없다', async ({ page }) => {
    await open(page, text, 'en', true)
    await page.keyboard.type('abc')

    await statusBar(page).getByRole('button', { name: '일시정지' }).tap()

    await expect(menu(page)).toBeVisible()
    await expect(menu(page).locator('[aria-current="true"]')).toHaveText('이어 하기')
    await expect(page.locator('.pause-menu-guide')).toHaveCount(0)
    // 판은 멈춘 채 그대로다.
    await expect(correctChars(page)).toHaveCount(3)
  })

  test('360px에서 Esc 메뉴의 단추는 글 틀 안에 들어가고 가로 스크롤이 없다', async ({ page }) => {
    await open(page, text, 'en', true)
    await statusBar(page).getByRole('button', { name: '일시정지' }).tap()
    await expect(menu(page)).toBeVisible()

    for (const button of await menu(page).getByRole('button').all()) {
      await expectInside(button, page.locator('.sheet'))
    }
    await expectNoPageScroll(page)
  })

  test('처음부터 버튼은 친 글자를 지우고 바로 다시 칠 수 있게 한다', async ({ page }) => {
    await open(page, text, 'en', true)
    await page.keyboard.type('abc')
    await expect(correctChars(page)).toHaveCount(3)

    await statusBar(page).getByRole('button', { name: '처음부터' }).tap()

    await expect(correctChars(page)).toHaveCount(0)
    await expect(page.getByLabel('연습 입력')).toBeFocused()
    await page.keyboard.type('a')
    await expect(correctChars(page)).toHaveCount(1)
  })

  test('결과에서는 키 안내 대신 다음 글과 처음부터 다시 버튼이 보이고 단축키와 같은 동작을 한다', async ({
    page,
  }) => {
    await open(page, text, 'en', true)
    await page.keyboard.type(text)
    await expect(result(page)).toBeVisible()

    await expect(page.locator('.result-guide')).toHaveCount(0)
    await expect(statusBar(page).getByRole('button')).toHaveCount(0)
    for (const name of ['다음 글', '처음부터 다시']) {
      const button = result(page).getByRole('button', { name })
      await expect(button).toBeVisible()
      const box = (await button.boundingBox())!
      expect(box.width).toBeGreaterThanOrEqual(44)
      expect(box.height).toBeGreaterThanOrEqual(44)
    }
    await expectNoPageScroll(page)

    // 처음부터 다시: Tab, Enter와 같다.
    await result(page).getByRole('button', { name: '처음부터 다시' }).tap()
    await expect(result(page)).toHaveCount(0)
    await expect(correctChars(page)).toHaveCount(0)
    await expect(page.locator('.line').first()).toContainText(text)

    // 다음 글: Enter와 같다. 고정 원문이 아닌 다른 글이 나온다.
    await page.keyboard.type(text)
    await expect(result(page)).toBeVisible()
    await result(page).getByRole('button', { name: '다음 글' }).tap()
    await expect(result(page)).toHaveCount(0)
    await expect(page.locator('.source')).not.toContainText(text)
  })

  test('코드 글을 열면 글 틀 위에 실제 키보드 안내가 있고, 코드 글은 그대로 친다', async ({
    page,
  }) => {
    await open(page, 'int x;', 'c', true)

    const notice = page.getByText(CODE_NOTICE)
    await expect(notice).toBeVisible()
    const noticeBox = (await notice.boundingBox())!
    const sheetBox = (await page.locator('.sheet').boundingBox())!
    expect(noticeBox.y + noticeBox.height).toBeLessThanOrEqual(sheetBox.y)
    await expect(notice).toHaveCSS('border-top-color', await themeColor(page, '--accent'))
    await expectNoPageScroll(page)

    await page.keyboard.type('int')
    await expect(correctChars(page)).toHaveCount(3)
  })

  test('한국어와 영어 글에는 코드 안내가 없다', async ({ page }) => {
    await open(page, text, 'en', true)
    await expect(page.locator('.sheet')).toBeVisible()

    await expect(page.getByText(CODE_NOTICE)).toHaveCount(0)
  })

  test('글 목록 서랍 아래 키 안내는 숨고, 서랍을 열고 코드 글을 고를 수 있다', async ({ page }) => {
    await open(page, text, 'en', true)

    await page.getByRole('banner').getByRole('button', { name: '글 목록' }).tap()

    await expect(drawer(page)).toBeVisible()
    await expect(page.locator('.text-drawer-guide')).toHaveCount(0)
    await drawer(page).getByRole('tab', { name: '코드' }).tap()
    await expect(drawer(page).getByRole('radiogroup', { name: '코드 언어' })).toBeVisible()
    await expectNoPageScroll(page)
  })

  test('서랍이 열려 있는 동안 버튼은 판을 건드리지 않는다', async ({ page }) => {
    await open(page, text, 'en', true)
    await page.keyboard.type('abc')
    await page.getByRole('banner').getByRole('button', { name: '글 목록' }).tap()
    await expect(drawer(page)).toBeVisible()

    await expect(statusBar(page).getByRole('button', { name: '일시정지' })).toBeDisabled()
    await expect(statusBar(page).getByRole('button', { name: '처음부터' })).toBeDisabled()
    await expect(correctChars(page)).toHaveCount(3)
  })
})

test.describe('터치 없는 좁은 화면', () => {
  test.use({ hasTouch: false, viewport: NARROW })

  test('버튼과 코드 안내는 보이지 않고 키 안내가 그대로다', async ({ page }) => {
    await open(page, 'int x;', 'c', false)

    await expect(statusBar(page).getByRole('button')).toHaveCount(0)
    await expect(statusBar(page)).toContainText('Esc')
    await expect(page.getByText(CODE_NOTICE)).toHaveCount(0)

    await page.keyboard.press('Escape')
    await expect(menu(page)).toBeVisible()
    await expect(page.locator('.pause-menu-guide')).toBeVisible()

    await page.keyboard.press('Escape')
    await page.getByRole('banner').getByRole('button', { name: '글 목록' }).click()
    await expect(page.locator('.text-drawer-guide')).toBeVisible()
  })

  test('결과 아래에도 버튼 없이 키 안내가 그대로다', async ({ page }) => {
    await open(page, text, 'en', false)
    await page.keyboard.type(text)

    await expect(result(page)).toBeVisible()
    await expect(page.locator('.result-guide')).toBeVisible()
    await expect(result(page).getByRole('button')).toHaveCount(0)
  })
})
