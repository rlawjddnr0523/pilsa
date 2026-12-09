import { expect, test, type Page } from '@playwright/test'
import { builtinTexts } from '../src/builtin-texts'
import { toJamo, toSyllable } from '../src/hangul'

const first = Array.from(builtinTexts[0]!.source)[0]!
const [initial, medial, final] = toJamo(first)
/** 첫 글자에서 중성만 바꾼 오타. 첫 글자가 한글 음절이라고 본다. */
const typo = toSyllable([initial!, medial === 'ㅓ' ? 'ㅏ' : 'ㅓ', ...(final ? [final] : [])])

/** 난수를 0으로 고정해 첫 내장 글로 시작하고, 입력란에 포커스가 있는지 본다. */
async function open(page: Page) {
  await page.addInitScript(() => {
    Math.random = () => 0
  })
  await page.goto('/')
  await expect(page.locator('.line').first()).toContainText(builtinTexts[0]!.source.slice(0, 10))
  await expect(page.getByLabel('연습 입력')).toBeFocused()
  return page.context().newCDPSession(page)
}

const firstChar = (page: Page) => page.locator('.char').first()

test('Tab만 누르면 포커스가 그대로이고, 이어서 Enter를 누르면 처음부터 다시 한다', async ({
  page,
}) => {
  const cdp = await open(page)
  await cdp.send('Input.insertText', { text: first })
  await expect(firstChar(page)).toHaveAttribute('data-state', 'correct')

  await page.keyboard.press('Tab')

  await expect(page.getByLabel('연습 입력')).toBeFocused()
  await expect(firstChar(page)).toHaveAttribute('data-state', 'correct')

  await page.keyboard.press('Enter')

  await expect(firstChar(page)).toHaveAttribute('data-state', 'pending')
})

test('서랍의 Esc는 서랍만 닫고, 초점이 돌아온 글 목록 버튼에서 Space는 판으로 돌아오고 Esc는 메뉴를 연다', async ({
  page,
}) => {
  const cdp = await open(page)
  await cdp.send('Input.insertText', { text: first })
  const listButton = page.getByRole('button', { name: '글 목록' })
  await listButton.click()
  const drawer = page.getByRole('dialog', { name: '글 목록' })
  await expect(drawer).toBeVisible()

  await page.keyboard.press('Escape')

  await expect(drawer).toHaveCount(0)
  await expect(page.getByRole('group', { name: '일시정지 메뉴' })).toHaveCount(0)
  await expect(listButton).toBeFocused()

  await page.keyboard.press('Space')

  await expect(drawer).toHaveCount(0)
  await expect(page.getByLabel('연습 입력')).toBeFocused()

  await listButton.focus()
  await page.keyboard.press('Escape')

  await expect(page.getByRole('group', { name: '일시정지 메뉴' })).toBeVisible()
})

test('그만두면 부분 결과가 보이고, 결과 화면의 Enter는 다음 글을 시작한다', async ({ page }) => {
  const cdp = await open(page)
  await cdp.send('Input.insertText', { text: typo })

  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: '그만두기' }).click()

  const result = page.getByRole('region', { name: '결과' })
  await expect(result.getByText('부분 결과')).toBeVisible()
  await expect(result.getByRole('region', { name: '자주 틀린 자모' })).toContainText(`${medial} 1번`)

  await page.keyboard.press('Enter')

  await expect(result).toHaveCount(0)
  await expect(page.locator('.line').first()).toContainText(builtinTexts[1]!.source.slice(0, 10))
})
