import { expect, test, type Locator, type Page } from '@playwright/test'
import { startWithText } from './practice-text'
import { chooseTheme, themeColor } from './theme-value'

/** 키워드(int, return), 문자열, 숫자, 주석이 모두 들어 있는 원문. 파일 하나로 C와 Java 분석기가 모두 읽는다. */
const code = 'return f("a", 7); // z'

/** 원문에서 찾은 글자의 위치. 키워드, 문자열, 숫자, 주석, 색 없는 기호의 순서다. */
const at = {
  keyword: 0,
  string: code.indexOf('a"'),
  number: code.indexOf('7'),
  comment: code.indexOf('z'),
  plain: code.indexOf(';'),
}

/** 요소의 계산된 색을 화면에 그려지는 [r, g, b]로 읽는다. color-mix의 결과 표기도 읽을 수 있다. */
function rgbOf(locator: Locator, property: 'color' | 'background-color') {
  return locator.evaluate((el, p) => {
    const context = document.createElement('canvas').getContext('2d')!
    context.fillStyle = getComputedStyle(el).getPropertyValue(p)
    context.fillRect(0, 0, 1, 1)
    return Array.from(context.getImageData(0, 0, 1, 1).data).slice(0, 3)
  }, property)
}

/** WCAG 대비 */
function contrast(a: number[], b: number[]): number {
  const channel = (c: number) => ((c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
  const relative = ([r, g, bl]: number[]) =>
    0.2126 * channel(r!) + 0.7152 * channel(g!) + 0.0722 * channel(bl!)
  const [x, y] = [relative(a), relative(b)].sort((m, n) => n - m)
  return (x! + 0.05) / (y! + 0.05)
}

type Scheme = 'dark' | 'light'

/**
 * 코드 글을 열어 첫 글자를 누른다. via가 'system'이면 시스템 설정으로, 'switch'이면 시스템 설정은 반대로 두고
 * 테마 스위치로 colorScheme 테마를 고른다.
 */
async function open(
  page: Page,
  language: string,
  colorScheme: Scheme,
  via: 'system' | 'switch' = 'system',
) {
  const system: Scheme = via === 'system' ? colorScheme : colorScheme === 'dark' ? 'light' : 'dark'
  await page.emulateMedia({ colorScheme: system })
  await startWithText(page, code, language)
  await chooseTheme(page, colorScheme)
  await page.locator('.source').click()
  await expect(page.getByLabel('연습 입력')).toBeFocused()
}

const colorsAt = (page: Page) =>
  Promise.all(Object.values(at).map((i) => rgbOf(page.locator('.char').nth(i), 'color')))

for (const language of ['c', 'java']) {
  for (const [scheme, via] of [
    ['dark', 'system'],
    ['light', 'system'],
    ['dark', 'switch'],
    ['light', 'switch'],
  ] as const) {
    const how = via === 'system' ? '시스템 설정' : '테마 스위치'
    test(`${language}, ${how}으로 정한 ${scheme} 테마: 문법 색이 서로 구별되고, 안 친 글자는 흐리고 맞게 친 글자는 진하다`, async ({
      page,
    }) => {
      await open(page, language, scheme, via)
      // 원문은 글 틀 위에 놓이므로 글 틀의 바탕과 견준다.
      const background = await rgbOf(page.locator('.sheet'), 'background-color')

      const pending = await colorsAt(page)
      expect(new Set(pending.map(String)).size).toBe(pending.length)

      await page.keyboard.type(code)
      await expect(page.getByRole('dialog', { name: '결과' })).toBeVisible()
      const correct = await colorsAt(page)
      expect(new Set(correct.map(String)).size).toBe(correct.length)

      correct.forEach((color, i) => {
        expect(contrast(pending[i]!, background)).toBeGreaterThanOrEqual(3)
        expect(contrast(color, pending[i]!)).toBeGreaterThanOrEqual(1.5)
        // 맞게 친 글자가 배경에서 더 도드라진다.
        expect(contrast(color, background)).toBeGreaterThan(contrast(pending[i]!, background))
      })
    })
  }
}

test('틀린 글자는 문법 색이 아니라 틀림 색과 빨간 배경이다', async ({ page }) => {
  await open(page, 'c', 'dark')
  const chars = page.locator('.char')

  await page.keyboard.type('xx') // 키워드 두 글자를 틀린다

  await expect(chars.nth(0)).toHaveCSS('color', await themeColor(page, '--incorrect'))
  await expect(chars.nth(0)).toHaveCSS(
    'background-color',
    await themeColor(page, '--incorrect-background'),
  )
})

test('한국어와 영어 글에는 문법 색이 없다', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  for (const language of ['ko', 'en']) {
    await startWithText(page, code, language)

    await expect(page.locator('.char').first()).toHaveCSS(
      'color',
      await themeColor(page, '--pending'),
    )
    await expect(page.locator('.char[data-syntax]')).toHaveCount(0)
  }
})
