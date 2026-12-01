import { expect, test, type CDPSession, type Page } from '@playwright/test'
import { toJamo, toSyllable } from '../src/hangul'
import { placeholderSource } from '../src/placeholder-source'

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

async function startTyping(page: Page): Promise<CDPSession> {
  await page.goto('/')
  await page.getByRole('paragraph').click()
  await expect(page.getByLabel('연습 입력')).toBeFocused()
  return page.context().newCDPSession(page)
}

test('내장 글을 한글 입력기로 끝까지 치면 타수와 정확도가 보인다', async ({ page }) => {
  const cdp = await startTyping(page)

  await typeWithIme(cdp, placeholderSource)

  await expect(page.locator('.char[data-state="correct"]')).toHaveCount(
    Array.from(placeholderSource).length,
  )
  await expect(page.getByLabel('연습 입력')).toHaveValue('')
  const result = page.getByRole('region', { name: '결과' })
  await expect(result.getByRole('term')).toHaveText(['타수', '정확도'])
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
  await expect(target).toHaveCSS('text-decoration-color', 'rgb(211, 47, 47)') // 빨간 밑줄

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
