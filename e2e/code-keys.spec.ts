import { expect, test, type Page } from '@playwright/test'
import { builtinCTexts } from '../src/builtin-c-texts'
import { startWithText } from './practice-text'

/** E2E에서 칠 고정 C 원문. */
const code = 'ab;\ncd;'

/** 테스트 전용 시작 통로로 코드 고정 원문 판을 시작한다. */
async function startCode(page: Page) {
  await startWithText(page, code, 'c')
  await page.locator('.source').click()
  await expect(page.getByLabel('연습 입력')).toBeFocused()
}

const result = (page: Page) => page.getByRole('dialog', { name: '결과' })
const menu = (page: Page) => page.getByRole('group', { name: '일시정지 메뉴' })

test('치는 중의 Tab은 포커스를 옮기지 않고, 이어 누른 Enter는 판 입력이다', async ({ page }) => {
  await startCode(page)
  const chars = page.locator('.char')

  await page.keyboard.type('ab;')
  await page.keyboard.press('Tab')

  await expect(page.getByLabel('연습 입력')).toBeFocused()
  await expect(chars.nth(3)).toHaveAttribute('data-cursor')
  await expect(page.getByRole('listbox')).toHaveCount(0) // 자동완성은 없다

  await page.keyboard.press('Enter')

  await expect(chars.nth(3)).toHaveAttribute('data-state', 'correct')
  await expect(chars.nth(0)).toHaveAttribute('data-state', 'correct')
  await expect(chars.nth(4)).toHaveAttribute('data-cursor')
})

test('Esc 메뉴와 결과 화면에서는 Tab 다음 Enter로 처음부터 다시 친다', async ({ page }) => {
  await startCode(page)
  const chars = page.locator('.char')

  await page.keyboard.type('ab')
  await page.keyboard.press('Escape')
  await expect(menu(page)).toBeVisible()
  await page.keyboard.press('Tab')
  await expect(page.getByLabel('연습 입력')).toBeFocused()
  await page.keyboard.press('Enter')

  await expect(menu(page)).toHaveCount(0)
  await expect(chars.nth(0)).toHaveAttribute('data-cursor')
  await expect(page.locator('.char[data-state="pending"]')).toHaveCount(code.length)

  await page.keyboard.type(code)
  await expect(result(page)).toBeVisible()
  await page.keyboard.press('Tab')
  await page.keyboard.press('Enter')

  await expect(result(page)).toHaveCount(0)
  await expect(page.locator('.char[data-state="pending"]')).toHaveCount(code.length)
})

/** Enter를 누른 채 있는다. 이미 눌린 키를 다시 누르면 반복 keydown(repeat)이 간다. */
async function holdEnter(page: Page, afterFirstPress: () => Promise<void>) {
  await page.keyboard.down('Enter')
  await afterFirstPress()
  await page.keyboard.down('Enter')
  await page.keyboard.up('Enter')
}

/** 새 판이 아무 입력도 받지 않은 상태인지 확인한다. */
async function expectUntouched(page: Page) {
  const chars = page.locator('.char')
  await expect(chars.nth(0)).toHaveAttribute('data-cursor')
  await expect(page.locator('.char:not([data-state="pending"])')).toHaveCount(0)
}

test('Esc 메뉴와 결과 화면에서 다시 시작한 Enter를 누른 채 있어도 새 판에 들어가지 않는다', async ({
  page,
}) => {
  await startCode(page)

  await page.keyboard.type('ab')
  await page.keyboard.press('Escape')
  await page.keyboard.press('Tab')
  await holdEnter(page, () => expect(menu(page)).toHaveCount(0))
  await expectUntouched(page)

  await page.keyboard.type(code)
  await expect(result(page)).toBeVisible()
  await page.keyboard.press('Tab')
  await holdEnter(page, () => expect(result(page)).toHaveCount(0))
  await expectUntouched(page)
})

test('결과 화면에서 다음 글을 부른 Enter를 누른 채 있어도 다음 글에 들어가지 않는다', async ({
  page,
}) => {
  // 다음 글은 무작위로 고른다. 난수를 고정해 첫 편이 나오게 한다.
  await page.addInitScript(() => {
    Math.random = () => 0
  })
  await startCode(page)

  await page.keyboard.type(code)
  await expect(result(page)).toBeVisible()
  await holdEnter(page, () => expect(result(page)).toHaveCount(0))

  await expect(page.locator('.line').first()).toHaveText(
    `${builtinCTexts[0]!.source.split('\n')[0]}↵`,
  )
  await expectUntouched(page)
})

test('Esc 메뉴의 버튼이 동작한다', async ({ page }) => {
  await startCode(page)
  const chars = page.locator('.char')

  await page.keyboard.type('ab')
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: '이어 하기' }).click()
  await expect(menu(page)).toHaveCount(0)
  await expect(chars.nth(2)).toHaveAttribute('data-cursor')

  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: '처음부터 다시' }).click()
  await expect(chars.nth(0)).toHaveAttribute('data-cursor')

  await page.keyboard.type('a')
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: '그만두기' }).click()
  await expect(result(page)).toContainText('부분 결과')
})

test('입력기가 한글 상태이면 영어 글처럼 한/영 안내가 뜨고, 영문으로 치면 사라진다', async ({
  page,
}) => {
  await startCode(page)
  const cdp = await page.context().newCDPSession(page)
  const mismatch = page.getByText('한/영 전환을 확인하세요')
  const chars = page.locator('.char')

  // 첫 입력: OS 한글 입력기처럼 조합 중 글자를 보낸다. 확정 전에도 안내가 뜬다.
  await cdp.send('Input.imeSetComposition', { text: 'ㅁ', selectionStart: 1, selectionEnd: 1 })
  await expect(mismatch).toBeVisible()
  // 확정돼도 첫 입력은 무시되고 판은 시작하지 않는다.
  await cdp.send('Input.insertText', { text: 'ㅁ' })
  await expect(mismatch).toBeVisible()
  await expect(chars.nth(0)).toHaveAttribute('data-state', 'pending')
  await expect(chars.nth(0)).toHaveAttribute('data-cursor')

  await page.keyboard.type('ab')
  await expect(mismatch).toHaveCount(0)

  // 판 중간의 한글은 기호 자리여도 오타가 되고 안내가 뜬다. 원문 ';' 자리에 'ㅁ'을 친다.
  await cdp.send('Input.imeSetComposition', { text: 'ㅁ', selectionStart: 1, selectionEnd: 1 })
  await cdp.send('Input.insertText', { text: 'ㅁ' })
  await expect(mismatch).toBeVisible()
  await expect(chars.nth(2)).toHaveAttribute('data-state', 'incorrect')
  await expect(page.getByLabel('연습 입력')).toHaveValue('')

  await page.keyboard.press('Enter')
  await expect(chars.nth(3)).toHaveAttribute('data-state', 'correct')
})
