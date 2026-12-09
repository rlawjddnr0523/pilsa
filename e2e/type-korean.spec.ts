import { expect, test, type CDPSession, type Page } from '@playwright/test'
import { toJamo, toSyllable } from '../src/hangul'
import { builtinTexts } from '../src/builtin-texts'
import { practiceText, startWithPracticeText, startWithText } from './practice-text'
import { themeColor } from './theme-value'

function setComposition(cdp: CDPSession, text: string) {
  return cdp.send('Input.imeSetComposition', { text, selectionStart: 1, selectionEnd: 1 })
}

/**
 * 받침 없는 음절 뒤에 자음으로 시작하는 음절이 오면, 다음 글자의 초성이 받침으로 붙어 보이는
 * 도깨비불 글자(예: '하늘'을 치는 중의 '한')를 돌려준다. 없으면 null이다.
 */
function ghostSyllable(jamo: readonly string[], next: string | undefined): string | null {
  if (jamo.length !== 2 || next === undefined) return null
  const [nextInitial, nextMedial] = toJamo(next)
  if (nextMedial === undefined) return null
  try {
    return toSyllable([...jamo, nextInitial!])
  } catch {
    return null // ㄸ, ㅃ, ㅉ는 받침이 될 수 없다
  }
}

/**
 * OS 한글 입력기처럼 CDP로 조합 이벤트를 보내며 글을 친다.
 * 음절은 자모를 하나씩 더해 가며 조합하고, 도깨비불을 거쳐 확정한다. 그 밖의 글자는 바로 넣는다.
 */
async function typeWithIme(cdp: CDPSession, text: string) {
  const chars = Array.from(text)
  for (const [i, char] of chars.entries()) {
    const jamo = toJamo(char)
    if (jamo.length > 1) {
      for (let n = 1; n <= jamo.length; n++) await setComposition(cdp, toSyllable(jamo.slice(0, n)))
      const ghost = ghostSyllable(jamo, chars[i + 1])
      if (ghost !== null) await setComposition(cdp, ghost)
    }
    await cdp.send('Input.insertText', { text: char })
  }
}

/** 원문이 '죽는 날까지...'인 판을 시작한다. */
async function startTyping(page: Page): Promise<CDPSession> {
  await startWithPracticeText(page)
  await page.locator('.source').click()
  await expect(page.getByLabel('연습 입력')).toBeFocused()
  return page.context().newCDPSession(page)
}

test('내장 글을 목록에서 골라 한글 입력기로 끝까지 치면 타수와 정확도가 보인다', async ({ page }) => {
  const text = builtinTexts[0]!
  await page.goto('/')
  await page.getByRole('button', { name: '글 목록' }).click()
  await page.getByRole('button', { name: text.title }).click()
  await page.locator('.source').click()
  await expect(page.getByLabel('연습 입력')).toBeFocused()
  const cdp = await page.context().newCDPSession(page)

  await typeWithIme(cdp, text.source)

  // 화면에는 3줄만 그려지므로 맞은 글자 수 대신 결과의 정확도로 끝까지 맞게 쳤는지 본다.
  await expect(page.getByLabel('연습 입력')).toHaveValue('')
  const result = page.getByRole('region', { name: '결과' })
  await expect(result.getByRole('term')).toHaveText(['타수', '정확도', '고친 오타', '시간'])
  await expect(result.getByRole('definition').nth(1)).toHaveText('100%')
})

test('오타는 틀림으로 표시되고 커서는 다음 글자로 넘어간다', async ({ page }) => {
  const cdp = await startTyping(page)

  await typeWithIme(cdp, '죽은') // 원문은 '죽는'

  const chars = page.locator('.char')
  await expect(chars.nth(0)).toHaveAttribute('data-state', 'correct')
  await expect(chars.nth(1)).toHaveAttribute('data-state', 'incorrect')
  await expect(chars.nth(2)).toHaveAttribute('data-cursor')
  await expect(page.getByRole('region', { name: '결과' })).toHaveCount(0)
})

test('틀린 글자 위에 실제로 친 글자가 보이고, Backspace로 지워 다시 칠 수 있다', async ({ page }) => {
  const cdp = await startTyping(page)
  const target = page.locator('.char').nth(1) // 원문 '죽는'의 '는'

  await typeWithIme(cdp, '죽은')
  await expect(target).toHaveAttribute('data-state', 'incorrect')
  await expect(target.locator('.typed')).toHaveText('은')
  await expect(target.locator('.typed')).toBeVisible()

  await page.keyboard.press('Backspace')
  await expect(target).toHaveAttribute('data-state', 'pending')
  await expect(target).toHaveAttribute('data-cursor')
  await expect(target.locator('.typed')).toHaveCount(0)

  await typeWithIme(cdp, '는')
  await expect(target).toHaveAttribute('data-state', 'correct')
})

test('조합 중 글자는 원문 자리에 밑줄로 그려지고, 확정되면 원문 글자로 돌아간다', async ({ page }) => {
  const cdp = await startTyping(page)
  const target = page.locator('.char').first() // 원문 '죽는'의 '죽'

  await setComposition(cdp, 'ㅈ')
  await expect(target).toHaveText('ㅈ')
  await expect(target).toHaveAttribute('data-composing', 'neutral')
  await expect(target).toHaveCSS('text-decoration-line', 'underline')

  await setComposition(cdp, '조') // ㅜ 대신 ㅗ를 쳤다
  await expect(target).toHaveAttribute('data-composing', 'incorrect')
  // 틀림 색 밑줄
  await expect(target).toHaveCSS('text-decoration-color', await themeColor(page, '--incorrect'))

  await setComposition(cdp, 'ㅈ') // 조합 중에 Backspace로 고친다
  await setComposition(cdp, '주')
  await setComposition(cdp, '죽')
  await expect(target).toHaveAttribute('data-composing', 'neutral')
  await cdp.send('Input.insertText', { text: '죽' })
  await expect(target).toHaveText('죽')
  await expect(target).not.toHaveAttribute('data-composing')
  await expect(target).toHaveAttribute('data-state', 'correct')
})

test('조합 중 글자를 모두 지우면 밑줄이 사라지고 원문 글자로 돌아간다', async ({ page }) => {
  const cdp = await startTyping(page)
  const target = page.locator('.char').first()

  await setComposition(cdp, 'ㅈ')
  await setComposition(cdp, '')

  await expect(target).toHaveText('죽')
  await expect(target).not.toHaveAttribute('data-composing')
})

test('숨긴 입력란에는 조합 중 글자만 남고, 확정되면 비워진다', async ({ page }) => {
  const cdp = await startTyping(page)
  const input = page.getByLabel('연습 입력')

  await setComposition(cdp, '주')
  await expect(input).toHaveValue('주')
  await setComposition(cdp, '죽')
  await cdp.send('Input.insertText', { text: '죽' })
  await expect(input).toHaveValue('')
  await setComposition(cdp, 'ㄴ')
  await expect(input).toHaveValue('ㄴ')
})

test('한글 글의 첫 입력이 영어면 한/영 전환 안내를 띄우고 그 입력은 무시한다', async ({ page }) => {
  const cdp = await startTyping(page)
  const guide = page.getByText('한/영 전환을 확인하세요')
  const first = page.locator('.char').first() // 원문 '죽는'의 '죽'
  const metrics = page.getByRole('region', { name: '상태 막대' })

  await page.keyboard.type('w') // 영어 상태에서 ㅈ 자리를 쳤다

  await expect(guide).toBeVisible()
  await expect(first).toHaveAttribute('data-state', 'pending')
  await expect(first).toHaveAttribute('data-cursor')
  await expect(metrics.getByRole('definition').nth(2)).toHaveText('0:00')

  await typeWithIme(cdp, '죽')

  await expect(guide).toHaveCount(0)
  await expect(first).toHaveAttribute('data-state', 'correct')
})

test.describe('줄 나눔과 3줄 표시', () => {
  test.use({ viewport: { width: 360, height: 800 } })

  test('항상 3줄이 보이고, 줄은 단어 경계(공백 뒤)에서 나뉜다', async ({ page }) => {
    await startTyping(page)

    const lines = page.locator('.line')
    await expect(lines).toHaveCount(3)
    const texts = await lines.allTextContents()
    for (const text of texts.slice(0, -1)) expect(text.endsWith(' ')).toBe(true)
  })

  test('커서가 셋째 줄로 넘어가면 한 줄씩 올라가 커서 줄이 둘째 줄에 온다', async ({ page }) => {
    // 좁은 화면(640px 이하)은 글자가 작아 practiceText 하나가 3줄에 다 들어가므로, 더 긴 글로 친다.
    await startWithText(page, `${practiceText} ${practiceText}`)
    await page.locator('.source').click()
    await expect(page.getByLabel('연습 입력')).toBeFocused()
    const cdp = await page.context().newCDPSession(page)
    const lines = page.locator('.line')
    const firstLineBefore = (await lines.first().textContent())!

    await typeWithIme(cdp, practiceText.slice(0, 40))

    await expect(lines).toHaveCount(3)
    await expect(lines.first()).not.toHaveText(firstLineBefore)
    await expect(lines.nth(1).locator('.char[data-cursor]')).toHaveCount(1)
  })

  test('창 폭이 바뀌면 줄을 다시 나눈다', async ({ page }) => {
    await startTyping(page)
    const firstLineNarrow = await page.locator('.line').first().textContent()

    await page.setViewportSize({ width: 1400, height: 800 })

    await expect(page.locator('.line').first()).not.toHaveText(firstLineNarrow!)
  })

  test('글 끝까지 치면 더 올리지 않고 마지막 3줄을 보여 준다', async ({ page }) => {
    const cdp = await startTyping(page)

    await cdp.send('Input.insertText', { text: practiceText })

    await expect(page.getByRole('region', { name: '결과' })).toBeVisible()
    await expect(page.locator('.line')).toHaveCount(3)
  })
})

test('조합 중에 Esc로 메뉴를 연 뒤 그만두기를 누르면, 조합 중 글자는 확정되어 판정되고 결과가 보인다', async ({
  page,
}) => {
  const cdp = await startTyping(page)
  await cdp.send('Input.insertText', { text: '죽' })
  await setComposition(cdp, '느') // 원문 '는' 자리

  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: '그만두기' }).click()

  await expect(page.getByRole('region', { name: '결과' })).toBeVisible()
  await expect(page.locator('.char').nth(1)).toHaveAttribute('data-state', 'incorrect')
})

test('조합 중에 누른 Tab과 Enter는 처음부터 다시 하지 않는다', async ({ page }) => {
  const cdp = await startTyping(page)
  await cdp.send('Input.insertText', { text: '죽' })
  await setComposition(cdp, '느')

  await page.keyboard.press('Tab')
  await page.keyboard.press('Enter')
  await setComposition(cdp, '는')
  await cdp.send('Input.insertText', { text: '는' })

  const chars = page.locator('.char')
  await expect(chars.nth(0)).toHaveAttribute('data-state', 'correct')
  await expect(chars.nth(1)).toHaveAttribute('data-state', 'correct')
})
