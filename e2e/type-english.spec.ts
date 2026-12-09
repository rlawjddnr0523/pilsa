import { expect, test, type Page } from '@playwright/test'
import { builtinEnglishTexts } from '../src/builtin-english-texts'
import { startWithText } from './practice-text'

/** E2E에서 칠 고정 영어 원문. 대문자, 쉼표, 작은따옴표, 하이픈, 숫자, 마침표가 들어 있다. */
const englishText = "It's a well-known fact: 3 cats sleep."

/** 테스트 전용 시작 통로로 영어 고정 원문 판을 시작한다. */
async function startEnglish(page: Page) {
  await startWithText(page, englishText, 'en')
  await page.locator('.source').click()
  await expect(page.getByLabel('연습 입력')).toBeFocused()
}

test('글 목록 서랍의 언어 탭에서 영어를 고르면 영어 내장 글로 판이 시작된다', async ({ page }) => {
  // 영어 글은 무작위로 고른다. 난수를 고정해 첫 편이 나오게 한다.
  await page.addInitScript(() => {
    Math.random = () => 0
  })
  await page.goto('/')
  await page.getByRole('button', { name: '글 목록' }).click()
  const drawer = page.getByRole('dialog', { name: '글 목록' })
  await expect(drawer.getByRole('tab', { name: '한국어' })).toHaveAttribute('aria-selected', 'true')

  await drawer.getByRole('tab', { name: '영어' }).click()

  // 화면에는 3줄만 그려지므로 원문 앞부분만 비교한다.
  const firstWords = builtinEnglishTexts[0]!.source.split(' ').slice(0, 3).join(' ')
  await expect(page.locator('.source')).toContainText(firstWords)

  // 서랍은 열린 채 영어 글을 보여 준다. 서랍을 닫으면 새 판을 칠 수 있다.
  await expect(drawer.getByRole('button', { name: builtinEnglishTexts[1]!.title })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(drawer).toHaveCount(0)
  await page.locator('.source').click()
  await page.keyboard.type(builtinEnglishTexts[0]!.source[0]!)
  await expect(page.locator('.char').first()).toHaveAttribute('data-state', 'correct')
})

test('시작 통로로 지정한 영어 원문을 키보드로 끝까지 치면 타수와 정확도가 보인다', async ({ page }) => {
  await startEnglish(page)

  await page.keyboard.type(englishText)

  await expect(page.getByLabel('연습 입력')).toHaveValue('')
  const result = page.getByRole('dialog', { name: '결과' })
  await expect(result.getByRole('term')).toHaveText(['타수', '정확도', '고친 오타', '시간'])
  await expect(result.getByRole('definition').nth(1)).toHaveText('100%')
  // 분당 타수는 크게, WPM은 그 옆에 작게 보인다.
  const keystrokes = result.locator('.keystrokes')
  const wpm = result.locator('.wpm')
  await expect(keystrokes).toHaveText(/^\d+$/)
  await expect(wpm).toHaveText(/^\d+ WPM$/)
  const fontSize = (element: Element) => parseFloat(getComputedStyle(element).fontSize)
  expect(await keystrokes.evaluate(fontSize)).toBeGreaterThan(await wpm.evaluate(fontSize))
})

test('영어 결과에는 자주 틀린 글자가 목표 글자별로 보이고, 공백은 이름으로 보인다', async ({
  page,
}) => {
  await startEnglish(page)

  await page.keyboard.type("it'sx") // 'I' 자리에 'i', 첫 공백 자리에 'x'
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: '그만두기' }).click()

  const frequent = page.getByRole('region', { name: '자주 틀린 글자' })
  await expect(frequent.getByRole('listitem')).toHaveText(['I 1번', '공백 1번'])
})

test('대문자 자리에 소문자를 치면 오타로 표시되고 친 글자가 위에 보인다', async ({ page }) => {
  await startEnglish(page)
  const first = page.locator('.char').first() // 원문 'It's'의 'I'

  await page.keyboard.type('it')

  await expect(first).toHaveAttribute('data-state', 'incorrect')
  await expect(first.locator('.typed')).toHaveText('i')
  await expect(page.locator('.char').nth(1)).toHaveAttribute('data-state', 'correct')
  await expect(page.locator('.char').nth(2)).toHaveAttribute('data-cursor')
  await expect(page.getByLabel('연습 입력')).toHaveValue('')

  await page.keyboard.press('Backspace')
  await page.keyboard.press('Backspace')
  await page.keyboard.type('I')
  await expect(first).toHaveAttribute('data-state', 'correct')
})

test('입력기가 한글 상태이면 조합 중 글자에서 한/영 안내가 뜨고, 영문으로 치면 사라진다', async ({
  page,
}) => {
  await startEnglish(page)
  const cdp = await page.context().newCDPSession(page)
  const mismatch = page.getByText('한/영 전환을 확인하세요')
  const first = page.locator('.char').first()

  // 첫 입력: OS 한글 입력기처럼 조합 중 글자를 보낸다. 확정 전에도 안내가 뜬다.
  await cdp.send('Input.imeSetComposition', { text: 'ㅑ', selectionStart: 1, selectionEnd: 1 })
  await expect(mismatch).toBeVisible()
  // 확정돼도 첫 입력은 무시되고 판은 시작하지 않는다.
  await cdp.send('Input.insertText', { text: 'ㅑ' })
  await expect(mismatch).toBeVisible()
  await expect(first).toHaveAttribute('data-state', 'pending')
  await expect(first).toHaveAttribute('data-cursor')

  await page.keyboard.type('It')
  await expect(mismatch).toHaveCount(0)
  await expect(first).toHaveAttribute('data-state', 'correct')

  // 판 중간의 한글은 오타가 되고 안내가 뜬다. 원문 'a' 자리에 'ㅁ'을 친다.
  await page.keyboard.type("'s ")
  await cdp.send('Input.imeSetComposition', { text: 'ㅁ', selectionStart: 1, selectionEnd: 1 })
  await cdp.send('Input.insertText', { text: 'ㅁ' })
  await expect(mismatch).toBeVisible()
  await expect(page.locator('.char').nth(5)).toHaveAttribute('data-state', 'incorrect')
})

test('영어 글에서도 Esc 메뉴와 단어 지우기가 동작한다', async ({ page }) => {
  await startEnglish(page)

  await page.keyboard.type("It's a")
  await page.keyboard.press('Alt+Backspace') // 'a'
  await page.keyboard.press('Alt+Backspace') // "It's "
  await expect(page.locator('.char').first()).toHaveAttribute('data-cursor')

  await page.keyboard.type('It')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('group', { name: '일시정지 메뉴' })).toBeVisible()
  await page.getByRole('button', { name: '그만두기' }).click()
  await expect(page.getByRole('dialog', { name: '결과' })).toContainText('부분 결과')
})
