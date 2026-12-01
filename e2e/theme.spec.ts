import { builtinTexts } from '../src/builtin-texts'
import { expect, test, type CDPSession, type Locator, type Page } from '@playwright/test'

function setComposition(cdp: CDPSession, text: string) {
  return cdp.send('Input.imeSetComposition', { text, selectionStart: 1, selectionEnd: 1 })
}

async function open(page: Page, colorScheme: 'dark' | 'light') {
  await page.emulateMedia({ colorScheme })
  await page.goto('/')
  // 원문이 '죽는...'으로 시작하는 임시 내장 글 「서시」를 골라 친다.
  await page.getByRole('button', { name: '글 목록' }).click()
  await page.getByRole('button', { name: builtinTexts.find((text) => text.id === 'seosi')!.title }).click()
  await page.locator('.source').click()
  return page.context().newCDPSession(page)
}

const style = (locator: Locator, property: string) =>
  locator.evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), property)

const bodyBackground = (page: Page) =>
  page.evaluate(() => getComputedStyle(document.body).backgroundColor)

function luminance(rgb: string): number {
  const [r, g, b] = rgb.match(/\d+/g)!.map(Number)
  return (0.2126 * r! + 0.7152 * g! + 0.0722 * b!) / 255
}

/** WCAG 대비. 글자가 배경 위에서 읽히는지 본다. */
function contrast(foreground: string, background: string): number {
  const channel = (c: number) => ((c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
  const relative = (rgb: string) => {
    const [r, g, b] = rgb.match(/\d+/g)!.map(Number)
    return 0.2126 * channel(r!) + 0.7152 * channel(g!) + 0.0722 * channel(b!)
  }
  const [a, b] = [relative(foreground), relative(background)].sort((x, y) => y - x)
  return (a! + 0.05) / (b! + 0.05)
}

test('D2Coding 웹폰트가 불러와져 원문에 쓰이고, OFL 라이선스 파일이 함께 배포된다', async ({ page }) => {
  await page.goto('/')

  await expect(page.locator('.source')).toHaveCSS('font-family', /D2Coding/)
  const loaded = await page.evaluate(async () => {
    await document.fonts.ready
    return [...document.fonts].some((f) => f.family.includes('D2Coding') && f.status === 'loaded')
  })
  expect(loaded).toBe(true)

  const license = await page.request.get('./fonts/OFL.txt')
  expect(license.ok()).toBe(true)
  expect(await license.text()).toContain('SIL OPEN FONT LICENSE Version 1.1')
})

test('시스템 설정이 어두우면 어두운 테마, 밝으면 밝은 테마다', async ({ page }) => {
  await open(page, 'dark')
  const dark = await bodyBackground(page)

  await page.emulateMedia({ colorScheme: 'light' })
  const light = await bodyBackground(page)

  expect(luminance(dark)).toBeLessThan(0.2)
  expect(luminance(light)).toBeGreaterThan(0.8)
})

for (const scheme of ['dark', 'light'] as const) {
  test(`${scheme} 테마에서 맞음, 틀림, 아직 안 침, 조합 중(중립/틀림) 색이 구분된다`, async ({ page }) => {
    const cdp = await open(page, scheme)
    // 원문 '죽는 날까지 ...'에 '죽은'을 쳐서 맞음 하나, 틀림 하나를 만든다.
    for (const char of ['죽', '은']) {
      await setComposition(cdp, char)
      await cdp.send('Input.insertText', { text: char })
    }
    const chars = page.locator('.char')

    await setComposition(cdp, 'ㅎ') // 공백 자리에서 조합 중: 이어질 수 없어 틀림
    await expect(chars.nth(2)).toHaveAttribute('data-composing', 'incorrect')
    const composingIncorrect = await style(chars.nth(2), 'text-decoration-color')

    await setComposition(cdp, '')
    await cdp.send('Input.insertText', { text: ' ' })
    await setComposition(cdp, 'ㄴ') // '날'의 초성: 이어질 수 있어 중립
    await expect(chars.nth(3)).toHaveAttribute('data-composing', 'neutral')
    const composingNeutral = await style(chars.nth(3), 'text-decoration-color')

    const correct = await style(chars.nth(0), 'color')
    const incorrect = await style(chars.nth(1), 'color')
    const incorrectBackground = await style(chars.nth(1), 'background-color')
    const pending = await style(chars.nth(5), 'color')

    expect(new Set([correct, incorrect, pending]).size).toBe(3)
    const background = await bodyBackground(page)
    for (const text of [correct, incorrect, pending, composingIncorrect, composingNeutral]) {
      expect(contrast(text, background)).toBeGreaterThanOrEqual(3)
    }
    expect(incorrectBackground).not.toBe(await bodyBackground(page))
    expect(composingIncorrect).not.toBe(composingNeutral)
    expect(composingIncorrect).toBe(incorrect)
  })
}
