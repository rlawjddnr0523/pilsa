import { expect, test, type Page } from '@playwright/test'

async function openDialog(page: Page) {
  await page.goto('/')
  await page.getByRole('button', { name: '글 붙여넣기' }).click()
  return page.getByRole('dialog', { name: '글 붙여넣기' })
}

/** 보이는 원문의 앞부분. 웹폰트가 로드되면 3줄에 들어가는 글자 수가 바뀌므로 전체를 비교하지 않는다. */
async function sourceStart(page: Page) {
  const start = (await page.locator('.source').textContent())!.slice(0, 30).trim()
  expect(start).not.toBe('')
  return start
}

test('붙여넣은 글은 정규화되어 바로 판이 시작된다', async ({ page }) => {
  const dialog = await openDialog(page)

  await dialog.getByLabel('붙여넣을 글').fill('“안녕”…\n\n  하세요 😀')
  await dialog.getByRole('button', { name: '시작' }).click()

  await expect(dialog).toBeHidden()
  await expect(page.locator('.source')).toHaveText('"안녕"... 하세요')
  await expect(page.getByLabel('연습 입력')).toBeFocused()
})

test('정규화한 뒤 빈 글이면 시작하지 않고 안내한다', async ({ page }) => {
  const dialog = await openDialog(page)
  const before = await sourceStart(page)

  await dialog.getByLabel('붙여넣을 글').fill(' 😀 \n')
  await dialog.getByRole('button', { name: '시작' }).click()

  await expect(dialog.getByRole('alert')).toBeVisible()
  await expect(dialog).toBeVisible()
  await expect(page.locator('.source')).toContainText(before)
})

test('대화상자가 열린 동안에는 판 입력을 받지 않는다', async ({ page }) => {
  await openDialog(page)
  const cdp = await page.context().newCDPSession(page)

  await cdp.send('Input.insertText', { text: '죽' })

  await expect(page.locator('.char[data-state="correct"]')).toHaveCount(0)
  await expect(page.getByLabel('연습 입력')).not.toBeFocused()
})

test('대화상자 입력란에서 한글 조합이 평소대로 동작한다', async ({ page }) => {
  const dialog = await openDialog(page)
  const cdp = await page.context().newCDPSession(page)
  const textarea = dialog.getByLabel('붙여넣을 글')
  await textarea.focus()

  await cdp.send('Input.imeSetComposition', { text: '하', selectionStart: 1, selectionEnd: 1 })
  await cdp.send('Input.insertText', { text: '하' })

  await expect(textarea).toHaveValue('하')
})

test('Esc로 닫은 뒤 Enter를 누르면 대화상자를 다시 열지 않고 판으로 돌아온다', async ({ page }) => {
  const dialog = await openDialog(page)
  await dialog.getByLabel('붙여넣을 글').focus()
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(page.getByRole('button', { name: '글 붙여넣기' })).toBeFocused()

  await page.keyboard.press('Enter')

  await expect(page.getByLabel('연습 입력')).toBeFocused()
  await expect(dialog).toBeHidden()
})

test('취소하면 대화상자가 닫히고 글은 그대로다', async ({ page }) => {
  const dialog = await openDialog(page)
  const before = await sourceStart(page)

  await dialog.getByRole('button', { name: '취소' }).click()

  await expect(dialog).toBeHidden()
  await expect(page.locator('.source')).toContainText(before)
})
