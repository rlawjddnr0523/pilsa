import { expect, test, type Page } from '@playwright/test'
import { startWithText } from './practice-text'
import { chooseTheme, themeColor } from './theme-value'

// 치는 줄만 크게: 커서 줄만 원래 크기, 나머지 줄은 85% 크기로 흐리게. 줄 나눔은 그대로다.

const text = Array.from({ length: 12 }, () => 'lorem ipsum dolor sit amet').join(' ')

const lines = (page: Page) => page.locator('.line')
const fontSizeOf = (line: ReturnType<Page['locator']>) =>
  line.evaluate((el) => parseFloat(getComputedStyle(el).fontSize))

/** 페이지를 열고 연습 글을 눌러 입력란에 초점을 준다. */
async function open(page: Page) {
  await startWithText(page, text, 'en')
  await page.locator('.source').click()
  await expect(page.getByLabel('연습 입력')).toBeFocused()
}

for (const viewport of [
  { width: 1000, height: 800 },
  { width: 360, height: 700 },
]) {
  test.describe(`${viewport.width}px`, () => {
    test.use({ viewport })

    test('커서 줄만 크고 나머지 줄은 85% 크기다', async ({ page }) => {
      await open(page)

      const current = await fontSizeOf(page.locator('.line[data-current]'))
      const others = await fontSizeOf(page.locator('.line:not([data-current])').first())
      expect(others / current).toBeCloseTo(0.85, 1)
    })

    test('커서가 다음 줄로 넘어가도 줄이 다시 나뉘지 않고 줄 상자 높이도 같다', async ({ page }) => {
      await open(page)
      const before = await lines(page).allTextContents()
      const heights = await lines(page).evaluateAll((els) =>
        els.map((el) => el.getBoundingClientRect().height),
      )
      const firstLine = before[0]!

      await page.keyboard.type(firstLine)

      // 커서가 둘째 줄로 넘어가면 현재 줄 표시도 옮겨진다. 보이는 줄 안에서 첫 줄의 글은 그대로다.
      await expect(lines(page).nth(1)).toHaveAttribute('data-current', '')
      expect(await lines(page).allTextContents()).toEqual(before)
      const after = await lines(page).evaluateAll((els) =>
        els.map((el) => el.getBoundingClientRect().height),
      )
      for (const [i, height] of after.entries()) expect(height).toBeCloseTo(heights[i]!, 0)
    })
  })
}

test('다 친 줄의 맞은 글자 색은 현재 줄보다 흐리고, 틀린 글자 색은 그대로다', async ({ page }) => {
  await open(page)
  const first = (await lines(page).first().textContent())!

  await page.keyboard.type(`x${first.slice(1)}`)

  const colorOf = (selector: string) =>
    page.locator(selector).first().evaluate((el) => getComputedStyle(el).color)
  expect(await colorOf('.line:not([data-current]) .char[data-state="incorrect"]')).toBe(
    await themeColor(page, '--incorrect'),
  )
  expect(await colorOf('.line:not([data-current]) .char[data-state="correct"]')).not.toBe(
    await themeColor(page, '--text'),
  )
  await expect(
    page.locator('.line:not([data-current]) .char[data-state="incorrect"] .typed'),
  ).toBeVisible()
})

test('밝은 테마에서도 같다', async ({ page }) => {
  await open(page)
  await chooseTheme(page, 'light')

  const current = await fontSizeOf(page.locator('.line[data-current]'))
  const others = await fontSizeOf(page.locator('.line:not([data-current])').first())
  expect(others).toBeLessThan(current)
})

test('움직임 줄이기에서는 크기가 바로 바뀐다', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await open(page)

  const duration = await page
    .locator('.line')
    .first()
    .evaluate((el) => getComputedStyle(el).transitionDuration)
  expect(parseFloat(duration)).toBe(0)
})

test('코드 글은 줄 크기가 같다', async ({ page }) => {
  await startWithText(page, 'int a;\nint b;\nint c;', 'c')

  const sizes = await lines(page).evaluateAll((els) =>
    els.map((el) => getComputedStyle(el).fontSize),
  )
  expect(new Set(sizes).size).toBe(1)
})
