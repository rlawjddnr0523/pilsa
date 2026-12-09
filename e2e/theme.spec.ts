import { startWithPracticeText, startWithText } from './practice-text'
import { chooseTheme } from './theme-value'
import { expect, test, type CDPSession, type Locator, type Page } from '@playwright/test'

function setComposition(cdp: CDPSession, text: string) {
  return cdp.send('Input.imeSetComposition', { text, selectionStart: 1, selectionEnd: 1 })
}

type Scheme = 'dark' | 'light'

/**
 * 판을 시작하고 원문을 눌러 초점을 준다. via가 'system'이면 시스템 설정으로, 'switch'이면 시스템 설정은 반대로 두고
 * 테마 스위치로 colorScheme 테마를 고른다.
 */
async function open(page: Page, colorScheme: Scheme, via: 'system' | 'switch' = 'system') {
  const system: Scheme = via === 'system' ? colorScheme : colorScheme === 'dark' ? 'light' : 'dark'
  await page.emulateMedia({ colorScheme: system })
  // 원문이 '죽는 날까지...'인 판을 시작한다.
  await startWithPracticeText(page)
  await chooseTheme(page, colorScheme)
  await page.locator('.source').click()
  return page.context().newCDPSession(page)
}

const style = (locator: Locator, property: string) =>
  locator.evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), property)

const bodyBackground = (page: Page) =>
  page.evaluate(() => getComputedStyle(document.body).backgroundColor)

/** 원문이 놓인 글 틀의 바탕 */
const sheetBackground = (page: Page) => style(page.locator('.sheet'), 'background-color')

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

for (const [scheme, via] of [
  ['dark', 'system'],
  ['light', 'system'],
  ['dark', 'switch'],
  ['light', 'switch'],
] as const) {
  const how = via === 'system' ? '시스템 설정' : '테마 스위치'
  test(`${how}으로 정한 ${scheme} 테마에서 맞음, 틀림, 아직 안 침, 조합 중(중립/틀림) 색이 구분된다`, async ({ page }) => {
    const cdp = await open(page, scheme, via)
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
    const background = await sheetBackground(page)
    for (const text of [correct, incorrect, pending, composingIncorrect, composingNeutral]) {
      expect(contrast(text, background)).toBeGreaterThanOrEqual(4.5)
    }
    expect(incorrectBackground).not.toBe(background)
    expect(composingIncorrect).not.toBe(composingNeutral)
    expect(composingIncorrect).toBe(incorrect)
  })
}

test('테마 스위치로 테마를 바꾸면 시스템 설정과 달라지고, 다시 열어도 고른 테마로 보인다', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  await startWithPracticeText(page)
  expect(luminance(await bodyBackground(page))).toBeLessThan(0.2)

  await page.getByRole('button', { name: '밝은 테마로 바꾸기' }).click()
  expect(luminance(await bodyBackground(page))).toBeGreaterThan(0.8)

  await page.reload()
  expect(luminance(await bodyBackground(page))).toBeGreaterThan(0.8)
  await expect(page.getByRole('button', { name: '어두운 테마로 바꾸기' })).toBeVisible()
})

test('기억한 테마는 페이지가 그려지기 전에 적용되어 처음에 다른 테마가 번쩍이지 않는다', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.addInitScript(() => localStorage.setItem('pilsa-theme', 'light'))
  // body가 문서에 생기는 순간(스크립트로 뜨는 React보다 앞이다)의 테마를 적어 둔다.
  await page.addInitScript(() => {
    new MutationObserver((_, observer) => {
      if (!document.body) return
      ;(window as { themeAtBody?: string }).themeAtBody = document.documentElement.dataset.theme
      observer.disconnect()
    }).observe(document, { childList: true, subtree: true })
  })

  await startWithPracticeText(page)

  expect(await page.evaluate(() => (window as { themeAtBody?: string }).themeAtBody)).toBe('light')
})

test('테마 스위치는 키보드로 누를 수 있고, 누른 뒤에도 눌러 이어 칠 수 있다', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  await startWithText(page, 'abc', 'en')
  const toggle = page.getByRole('button', { name: '밝은 테마로 바꾸기' })

  await toggle.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('button', { name: '어두운 테마로 바꾸기' })).toBeVisible()
  expect(luminance(await bodyBackground(page))).toBeGreaterThan(0.8)

  // 스위치에 초점이 남아 있어도 키를 치면 판 입력으로 돌아와 친 글자가 판에 들어간다.
  await page.keyboard.type('a')
  await expect(page.getByLabel('연습 입력')).toBeFocused()
  await expect(page.locator('.char').first()).toHaveAttribute('data-state', 'correct')
})

test('마우스로 스위치를 누른 뒤 Space나 Enter부터 쳐도 테마가 또 바뀌지 않고 판으로 돌아간다', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  await startWithText(page, 'a b', 'en')
  await page.getByRole('button', { name: '밝은 테마로 바꾸기' }).click()
  await expect(page.getByRole('button', { name: '어두운 테마로 바꾸기' })).toBeVisible()

  await page.keyboard.press('Space')

  await expect(page.getByRole('button', { name: '어두운 테마로 바꾸기' })).toBeVisible()
  await expect(page.getByLabel('연습 입력')).toBeFocused()
})

test('움직임 줄이기를 켜면 테마를 바꿀 때 색이 전환 없이 곧바로 바뀐다', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' })
  await startWithPracticeText(page)

  await page.getByRole('button', { name: '밝은 테마로 바꾸기' }).click()

  for (const selector of ['body', '.sheet', '.top-bar']) {
    await expect(page.locator(selector)).toHaveCSS('transition-duration', '0s')
  }
})

/** 반투명한 색(rgba)을 불투명한 바탕(rgb) 위에 얹은 색을 rgb 문자열로 돌려준다. */
function over(translucent: string, base: string): string {
  const [r, g, b, a = 1] = translucent.match(/[\d.]+/g)!.map(Number)
  const [br, bg, bb] = base.match(/\d+/g)!.map(Number)
  const mix = (top: number, bottom: number) => Math.round(top * a + bottom * (1 - a))
  return `rgb(${mix(r!, br!)}, ${mix(g!, bg!)}, ${mix(b!, bb!)})`
}

for (const theme of ['light', 'dark'] as const) {
  test(`${theme}: 입력 안내(한/영, Caps Lock)의 글자는 안내 면 위에서 대비 4.5:1 이상이다`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme })
    await startWithText(page, 'abc', 'en')
    await chooseTheme(page, theme)
    await page.locator('.source').click()
    const cdp = await page.context().newCDPSession(page)

    // Caps Lock 상태는 keydown으로 알게 되고 그다음 입력에 실려 판에 전해진다. 그래서 keydown을 먼저 보내고,
    // 이어 한글 조합(첫 입력의 한/영 불일치)을 보내면 두 안내가 함께 뜬다.
    await page.getByLabel('연습 입력').evaluate((input) =>
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', modifierCapsLock: true, bubbles: true })),
    )
    await cdp.send('Input.imeSetComposition', { text: 'ㅑ', selectionStart: 1, selectionEnd: 1 })

    const notices = page.locator('.input-notices > *')
    await expect(notices).toHaveCount(2)
    for (const notice of await notices.all()) {
      // 안내 면은 요소의 계산된 배경이다: 바탕색(rgb) 위에 배경 이미지로 얹은 옅은 틀림 색(rgba)이 있으면 그것을 얹는다.
      const base = await style(notice, 'background-color')
      const layer = (await style(notice, 'background-image')).match(/rgba?\([^)]*\)/)?.[0]
      const face = layer ? over(layer, base) : base
      expect(contrast(await style(notice, 'color'), face)).toBeGreaterThanOrEqual(4.5)
    }
  })

  test(`${theme}: 부분 결과, 결과 화면, 서랍의 글자는 놓인 바탕 위에서 대비 4.5:1 이상이다`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme })
    await startWithText(page, 'The quick brown fox.', 'en')
    await chooseTheme(page, theme)
    await page.locator('.source').click()
    await page.keyboard.type('x') // 틀린 글자 하나
    await page.keyboard.press('Escape')
    await page.getByRole('button', { name: '그만두기' }).click()

    // 결과 창은 글 틀과 같은 면(--surface) 위에 있다.
    const result = page.getByRole('dialog', { name: '결과' })
    await expect(result.getByText('부분 결과')).toBeVisible()
    const background = await style(result, 'background-color')
    for (const target of [
      result.getByRole('heading', { name: '결과' }),
      result.getByText('부분 결과'),
      result.getByRole('term').first(),
      result.getByRole('definition').first(),
      result.getByRole('region', { name: '자주 틀린 글자' }).getByRole('heading'),
      result.locator('.frequent-jamo li').first(),
      result.locator('.result-guide'),
    ]) {
      expect(contrast(await style(target, 'color'), background)).toBeGreaterThanOrEqual(4.5)
    }

    // 서랍은 글 틀과 같은 면(--surface) 위에 있다.
    await page.keyboard.press('Escape') // 결과 화면의 Esc는 서랍을 연다
    const drawer = page.getByRole('dialog', { name: '글 목록' })
    await expect(drawer).toBeVisible()
    const surface = await style(drawer.locator('.text-drawer'), 'background-color')
    for (const target of [
      drawer.getByRole('heading', { name: '글 목록' }),
      drawer.getByRole('tab').first(),
      drawer.locator('.text-drawer-guide'),
    ]) {
      expect(contrast(await style(target, 'color'), surface)).toBeGreaterThanOrEqual(4.5)
    }
    // 글 카드의 글자는 카드 자신의 바탕 위에 있다.
    const card = drawer.locator('.text-card').first()
    const cardBackground = await style(card, 'background-color')
    for (const target of [
      card.locator('.text-card-title'),
      card.locator('.text-card-length'),
      card.locator('.text-card-preview'),
    ]) {
      expect(contrast(await style(target, 'color'), cardBackground)).toBeGreaterThanOrEqual(4.5)
    }
  })
}
