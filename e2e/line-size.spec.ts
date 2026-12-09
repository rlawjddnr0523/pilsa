import { expect, test, type Locator, type Page } from '@playwright/test'
import { startWithText } from './practice-text'
import { chooseTheme, themeColor } from './theme-value'

// 치는 줄만 크게: 커서 줄만 원래 크기, 나머지 줄은 85% 크기다. 색은 그대로다. 줄 나눔과 줄 높이도 그대로다.

const text = Array.from({ length: 12 }, () => 'lorem ipsum dolor sit amet').join(' ')

const lines = (page: Page) => page.locator('.line')
const fontSizeOf = (line: Locator) => line.evaluate((el) => parseFloat(getComputedStyle(el).fontSize))
const colorOf = (target: Locator) => target.evaluate((el) => getComputedStyle(el).color)

/** WCAG 대비 */
function contrast(foreground: string, background: string): number {
  const channel = (c: number) => ((c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
  const relative = (rgb: string) => {
    const [r, g, b] = rgb.match(/\d+/g)!.map(Number)
    return 0.2126 * channel(r!) + 0.7152 * channel(g!) + 0.0722 * channel(b!)
  }
  const [a, b] = [relative(foreground), relative(background)].sort((x, y) => y - x)
  return (a! + 0.05) / (b! + 0.05)
}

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

    test('커서가 다음 줄로 넘어가도 줄이 다시 나뉘지 않고, 크기가 바뀌는 중에도 줄 높이가 같다', async ({
      page,
    }) => {
      await open(page)
      const before = await lines(page).allTextContents()
      const heightsOf = () =>
        lines(page).evaluateAll((els) => els.map((el) => el.getBoundingClientRect().height))
      const initial = await heightsOf()

      await page.keyboard.type(before[0]!)
      // 전환이 도는 동안 몇 프레임을 재서, 줄 높이가 한 번도 흔들리지 않았는지 본다.
      const sampled = await page.evaluate(
        () =>
          new Promise<number[][]>((resolve) => {
            const samples: number[][] = []
            const sample = () => {
              samples.push(
                Array.from(document.querySelectorAll('.line'), (el) => el.getBoundingClientRect().height),
              )
              if (samples.length < 20) requestAnimationFrame(sample)
              else resolve(samples)
            }
            sample()
          }),
      )

      await expect(lines(page).nth(1)).toHaveAttribute('data-current', /.*/)
      expect(await lines(page).allTextContents()).toEqual(before)
      for (const heights of [...sampled, await heightsOf()]) {
        for (const [i, height] of heights.entries()) expect(height).toBeCloseTo(initial[i]!, 0)
      }
    })
  })
}

for (const theme of ['dark', 'light'] as const) {
  test(`${theme} 테마에서 작은 줄의 글자 대비가 4.5:1 이상이고 색은 그대로다`, async ({
    page,
  }) => {
    await open(page)
    await chooseTheme(page, theme)
    const [first, second] = await lines(page).allTextContents()

    // 첫 글자는 틀리고 나머지는 맞게 쳐서 첫 줄을 다 친 줄로 만들고, 둘째 줄(커서 줄)도 한 글자 맞게 친다.
    await page.keyboard.type(`x${first!.slice(1)}${second![0]}`)
    await expect(lines(page).nth(1)).toHaveAttribute('data-current', /.*/)

    const surface = await page.locator('.sheet').evaluate((el) => getComputedStyle(el).backgroundColor)
    const incorrect = page.locator('.line:not([data-current]) .char[data-state="incorrect"]').first()
    const done = page.locator('.line:not([data-current]) .char[data-state="correct"]').first()
    const doneInCurrent = page.locator('.line[data-current] .char[data-state="correct"]').first()
    const pending = page.locator('.line:not([data-current]) .char[data-state="pending"]').first()

    // 다 친 줄의 맞은 글자는 커서 줄의 맞은 글자와 색이 같고(흐리게 하지 않는다) 읽힌다.
    expect(await colorOf(done)).toBe(await colorOf(doneInCurrent))
    expect(await colorOf(done)).toBe(await themeColor(page, '--text'))
    expect(contrast(await colorOf(done), surface)).toBeGreaterThanOrEqual(4.5)
    // 칠 줄의 안 친 글자
    expect(contrast(await colorOf(pending), surface)).toBeGreaterThanOrEqual(4.5)
    // 틀린 글자는 색이 그대로이고 틀림 바탕 위에서 읽히며, 친 글자 작은 글씨도 보인다.
    expect(await colorOf(incorrect)).toBe(await themeColor(page, '--incorrect'))
    const incorrectBackground = await themeColor(page, '--incorrect-background')
    const [r, g, b, a] = incorrectBackground.match(/[\d.]+/g)!.map(Number)
    const [sr, sg, sb] = surface.match(/\d+/g)!.map(Number)
    const blend = (c: number, s: number) => Math.round(c * (a ?? 1) + s * (1 - (a ?? 1)))
    const face = `rgb(${blend(r!, sr!)}, ${blend(g!, sg!)}, ${blend(b!, sb!)})`
    expect(contrast(await colorOf(incorrect), face)).toBeGreaterThanOrEqual(4.5)
    await expect(incorrect.locator('.typed')).toBeVisible()
  })
}

test('움직임 줄이기에서는 크기가 바로 바뀐다', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await open(page)

  const duration = await lines(page)
    .first()
    .evaluate((el) => getComputedStyle(el).transitionDuration)
  expect(parseFloat(duration)).toBe(0)
})

test('코드 글은 줄 크기가 같다', async ({ page }) => {
  await startWithText(page, 'int a;\nint b;\nint c;', 'c')

  const sizes = await lines(page).evaluateAll((els) => els.map((el) => getComputedStyle(el).fontSize))
  expect(new Set(sizes).size).toBe(1)
})
