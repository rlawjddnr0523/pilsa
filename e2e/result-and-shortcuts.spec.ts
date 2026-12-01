import { expect, test, type Page } from '@playwright/test'
import { builtinTexts } from '../src/builtin-texts'

/** 난수를 0으로 고정해 첫 내장 글로 시작하고, 입력란에 포커스가 있는지 본다. */
async function open(page: Page) {
  await page.addInitScript(() => {
    Math.random = () => 0
  })
  await page.goto('/')
  await expect(page.locator('.source')).toHaveText(builtinTexts[0]!.source)
  await expect(page.getByLabel('연습 입력')).toBeFocused()
  return page.context().newCDPSession(page)
}

const firstChar = (page: Page) => page.locator('.char').first()

test('Tab만 누르면 포커스가 그대로이고, 이어서 Enter를 누르면 처음부터 다시 한다', async ({
  page,
}) => {
  const cdp = await open(page)
  await cdp.send('Input.insertText', { text: '죽' })
  await expect(firstChar(page)).toHaveAttribute('data-state', 'correct')

  await page.keyboard.press('Tab')

  await expect(page.getByLabel('연습 입력')).toBeFocused()
  await expect(firstChar(page)).toHaveAttribute('data-state', 'correct')

  await page.keyboard.press('Enter')

  await expect(firstChar(page)).toHaveAttribute('data-state', 'pending')
})

test('그만두면 부분 결과가 보이고, 결과 화면의 Enter는 다음 글을 시작한다', async ({ page }) => {
  const cdp = await open(page)
  await cdp.send('Input.insertText', { text: '줏' }) // 원문 '죽'의 ㄱ을 ㅅ으로 쳤다

  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: '그만두기' }).click()

  const result = page.getByRole('region', { name: '결과' })
  await expect(result.getByText('부분 결과')).toBeVisible()
  await expect(result.getByRole('region', { name: '자주 틀린 자모' })).toContainText('ㄱ 1번')

  await page.keyboard.press('Enter')

  await expect(result).toHaveCount(0)
  await expect(page.locator('.source')).toHaveText(builtinTexts[1]!.source)
})
