import { expect, type Page } from '@playwright/test'

/**
 * E2E에서 칠 고정 원문. 내장 글이 바뀌어도 테스트가 흔들리지 않도록 붙여넣기로 시작한다.
 * 받침, 도깨비불, 쉼표, 마침표가 고루 들어 있다.
 */
export const practiceText = '죽는 날까지 하늘을 우러러 한 점 부끄럼이 없기를, 잎새에 이는 바람에도 나는 괴로워했다.'

/** 페이지를 열고 고정 원문을 붙여넣어 판을 시작한다. */
export async function startWithPracticeText(page: Page) {
  await page.goto('/')
  await page.getByRole('button', { name: '글 붙여넣기' }).click()
  const dialog = page.getByRole('dialog', { name: '글 붙여넣기' })
  await dialog.getByLabel('붙여넣을 글').fill(practiceText)
  await dialog.getByRole('button', { name: '시작' }).click()
  await expect(dialog).toBeHidden()
}
