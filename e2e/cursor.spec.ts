import { expect, test, type Page } from '@playwright/test'
import { startWithText } from './practice-text'

// 커서: 원문 위에 따로 띄운 막대 하나다. 같은 줄 안에서는 미끄러지고, 줄이 바뀌면 바로 옮긴다.
// 조합 중이면 조합 중 글자 뒤에 붙고, 손을 멈추면 깜빡인다. 움직임 줄이기에서는 바로 옮기고 깜빡이지 않는다.

const text = Array.from({ length: 12 }, () => 'lorem ipsum dolor sit amet').join(' ')

/** 페이지를 열고 연습 글을 눌러 입력란에 초점을 준다. */
async function open(page: Page, source = text, lang = 'en') {
  await startWithText(page, source, lang)
  await page.locator('.source').click()
  await expect(page.getByLabel('연습 입력')).toBeFocused()
}

/**
 * 입력란에 글자를 넣고, 지금 칠 글자가 바뀐 바로 뒤에 커서에서 도는 transform 전환의 수를 센다.
 * 화면이 언제 다시 그려질지는 브라우저마다 다르므로, `data-cursor`가 옮겨 가기를 기다린다.
 * 커서는 같은 그리기 안에서 자리를 옮기므로, 이때 재면 0.1초 전환이 끝나기 전이다.
 */
function typeAndCountSlides(page: Page, char: string) {
  return page.evaluate(async (char) => {
    const source = document.querySelector('.source')!
    const before = source.querySelector('.char[data-cursor]')
    const moved = new Promise<void>((resolve) => {
      const observer = new MutationObserver(() => {
        if (source.querySelector('.char[data-cursor]') === before) return
        observer.disconnect()
        resolve()
      })
      observer.observe(source, { subtree: true, attributes: true, attributeFilter: ['data-cursor'] })
    })
    document.execCommand('insertText', false, char)
    await moved
    const cursor = document.querySelector('.cursor')!
    return cursor
      .getAnimations()
      .filter((a) => a instanceof CSSTransition && a.transitionProperty === 'transform').length
  }, char)
}

/** 커서 막대와 지금 칠 글자의 화면 위치. 미끄러짐이 끝난 뒤에 잰다. 깜빡임은 끝이 없으므로 기다리지 않는다. */
function spots(page: Page) {
  return page.evaluate(async () => {
    const cursor = document.querySelector<HTMLElement>('.cursor')!
    await new Promise((resolve) => requestAnimationFrame(resolve))
    await Promise.all(
      cursor
        .getAnimations()
        .filter((a) => a instanceof CSSTransition)
        .map((a) => a.finished),
    )
    const target = document.querySelector('.char[data-cursor]')!.getBoundingClientRect()
    const bar = cursor.getBoundingClientRect()
    return {
      bar: { left: bar.left, top: bar.top, height: bar.height },
      target: { left: target.left, right: target.right, top: target.top, height: target.height },
    }
  })
}

test('같은 줄 안에서는 0.1초 동안 ease-in-out으로 미끄러진다', async ({ page }) => {
  await open(page)
  const cursor = page.locator('.cursor')

  await expect(cursor).toHaveCSS('transition-duration', '0.1s')
  await expect(cursor).toHaveCSS('transition-timing-function', 'ease-in-out')
  expect(await typeAndCountSlides(page, 'l')).toBe(1)

  const { bar, target } = await spots(page)
  expect(bar.left).toBeCloseTo(target.left, 0)
})

test('줄이 바뀌면 미끄러지지 않고 바로 옮기며, 커서 줄 크기가 바뀐 뒤에도 글자에 맞는다', async ({
  page,
}) => {
  await open(page)
  const [first] = await page.locator('.line').allTextContents()

  await page.keyboard.type(first!.slice(0, -1))
  expect(await typeAndCountSlides(page, first!.at(-1)!)).toBe(0)
  await expect(page.locator('.line').nth(1)).toHaveAttribute('data-current', /.*/)

  await page.waitForTimeout(300) // 줄 글자 크기 전환(0.15초)이 끝나기를 기다린다
  const { bar, target } = await spots(page)
  expect(bar.left).toBeCloseTo(target.left, 0)
  expect(bar.top).toBeCloseTo(target.top, 0)
  expect(bar.height).toBeCloseTo(target.height, 0)
})

test('조합 중이면 커서가 조합 중 글자 뒤에 붙고, 확정되면 그 자리에서 움직이지 않는다', async ({
  page,
}) => {
  await open(page, '죽는 날까지', 'ko')
  const cdp = await page.context().newCDPSession(page)

  await cdp.send('Input.imeSetComposition', { text: '주', selectionStart: 1, selectionEnd: 1 })
  await expect(page.locator('.cursor')).toHaveAttribute('data-after', '')
  const composing = await spots(page)
  expect(composing.bar.left).toBeCloseTo(composing.target.right, 0)

  await cdp.send('Input.insertText', { text: '죽' })
  await expect(page.locator('.cursor')).not.toHaveAttribute('data-after')
  const confirmed = await spots(page)
  expect(confirmed.bar.left).toBeCloseTo(confirmed.target.left, 0)
  expect(confirmed.bar.left).toBeCloseTo(composing.bar.left, 0)
})

test('치는 동안은 깜빡이지 않고, 손을 멈추면 깜빡인다', async ({ page }) => {
  await open(page)
  const cursor = page.locator('.cursor')
  await expect(cursor).toHaveCSS('animation-name', 'cursor-blink')

  await page.keyboard.type('l')
  await expect(cursor).not.toHaveAttribute('data-blink')
  await expect(cursor).toHaveAttribute('data-blink', '')
  await expect(cursor).toHaveCSS('animation-name', 'cursor-blink')
})

test('움직임 줄이기에서는 바로 옮기고 깜빡이지 않는다', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await open(page)
  const cursor = page.locator('.cursor')

  await expect(cursor).toHaveAttribute('data-blink', '')
  await expect(cursor).toHaveCSS('animation-name', 'none')
  expect(await typeAndCountSlides(page, 'l')).toBe(0)
})

test('코드 글에서도 커서가 지금 칠 글자 앞에 있다', async ({ page }) => {
  await open(page, 'int a;\nint b;', 'c')

  await page.keyboard.type('in')

  const { bar, target } = await spots(page)
  expect(bar.left).toBeCloseTo(target.left, 0)
  expect(bar.top).toBeCloseTo(target.top, 0)
})
