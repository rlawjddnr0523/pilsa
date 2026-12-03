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

test('글 목록 위의 언어 선택에서 영어를 고르면 영어 내장 글로 판이 시작된다', async ({ page }) => {
  // 영어 글은 무작위로 고른다. 난수를 고정해 첫 편이 나오게 한다.
  await page.addInitScript(() => {
    Math.random = () => 0
  })
  await page.goto('/')
  await page.getByRole('button', { name: '글 목록' }).click()
  await expect(page.getByRole('radio', { name: '한국어' })).toBeChecked()

  // 고르면 목록이 닫히므로 check()의 클릭 뒤 확인이 실패한다. click()을 쓴다.
  await page.getByRole('radio', { name: '영어' }).click()

  // 화면에는 3줄만 그려지므로 원문 앞부분만 비교한다.
  const firstWords = builtinEnglishTexts[0]!.source.split(' ').slice(0, 3).join(' ')
  await expect(page.locator('.source')).toContainText(firstWords)
  await expect(page.getByRole('region', { name: '글 목록' })).toHaveCount(0)
})

test('시작 통로로 지정한 영어 원문을 키보드로 끝까지 치면 타수와 정확도가 보인다', async ({ page }) => {
  await startEnglish(page)

  await page.keyboard.type(englishText)

  await expect(page.getByLabel('연습 입력')).toHaveValue('')
  const result = page.getByRole('region', { name: '결과' })
  await expect(result.getByRole('term')).toHaveText(['타수', '정확도', '고친 오타', '시간'])
  await expect(result.getByRole('definition').nth(1)).toHaveText('100%')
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
  await expect(page.getByRole('region', { name: '결과' })).toContainText('부분 결과')
})
