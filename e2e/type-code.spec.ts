import { expect, test, type Page } from '@playwright/test'
import { startWithText } from './practice-text'

/** E2E에서 칠 고정 C 원문. 들여쓰기, 빈 줄, 파일 끝의 줄바꿈이 들어 있다. */
const code = 'int main(void) {\n    int n = 3;\n\n    return n;\n}\n'

/** 사용자가 치는 키. 들여쓰기, 빈 줄, 파일 끝의 줄바꿈은 치지 않는다. */
const typedKeys = 'int main(void) {\nint n = 3;\nreturn n;\n}'

/** 테스트 전용 시작 통로로 코드 고정 원문 판을 시작한다. */
async function startCode(page: Page, source: string = code) {
  await startWithText(page, source, 'c')
  await page.locator('.source').click()
  await expect(page.getByLabel('연습 입력')).toBeFocused()
}

const result = (page: Page) => page.getByRole('region', { name: '결과' })

test('코드 원문이 줄 모양과 들여쓰기 그대로 보인다', async ({ page }) => {
  await startCode(page)

  const lines = page.locator('.line')
  await expect(lines).toHaveCount(5)
  expect(await lines.evaluateAll((els) => els.map((el) => el.textContent))).toEqual([
    'int main(void) {↵',
    '    int n = 3;↵',
    '',
    '    return n;↵',
    '}',
  ])
  // 들여쓰기는 화면에서 폭을 차지하고, 빈 줄도 한 줄 높이를 차지한다.
  const left = (line: number, char: number) =>
    lines.nth(line).locator('.char').nth(char).boundingBox()
  expect((await left(1, 4))!.x).toBeGreaterThan((await left(1, 0))!.x)
  expect((await lines.nth(2).boundingBox())!.height).toBeGreaterThan(0)
})

test('키보드로 줄 끝에서 Enter를 치며 끝까지 가면 결과가 보인다', async ({ page }) => {
  await startCode(page)

  await page.keyboard.type(typedKeys)

  await expect(page.getByLabel('연습 입력')).toHaveValue('')
  await expect(result(page).getByRole('term')).toHaveText(['타수', '정확도', '고친 오타', '시간'])
  await expect(result(page).getByRole('definition').nth(1)).toHaveText('100%')
  await expect(page.locator('.char[data-state="incorrect"]')).toHaveCount(0)
})

test('Enter 오타와 Enter 자리의 오타가 보인다', async ({ page }) => {
  await startCode(page, 'ab\ncd')
  const chars = page.locator('.char')

  await page.keyboard.type('a\nx') // 'b' 자리에 Enter, Enter 자리에 'x'

  await expect(chars.nth(1)).toHaveAttribute('data-state', 'incorrect')
  await expect(chars.nth(1).locator('.typed')).toHaveText('↵')
  await expect(chars.nth(2)).toHaveAttribute('data-state', 'incorrect')
  await expect(chars.nth(2).locator('.typed')).toHaveText('x')
  await expect(chars.nth(3)).toHaveAttribute('data-cursor')
})

test('판을 끝낸 Enter는 다음 글로 넘어가지 않는다', async ({ page }) => {
  const errors: Error[] = []
  page.on('pageerror', (error) => errors.push(error))
  await startCode(page, 'ab')

  await page.keyboard.type('a\n') // 마지막 'b' 자리를 Enter로 틀려 끝낸다

  await expect(result(page)).toBeVisible()
  // 아직 코드 내장 글이 없어, 다음 글을 요청했다면 고를 글이 없다는 오류가 난다.
  expect(errors).toEqual([])
})

test('자동 입력 기호는 건너뛸 수 있고, 남은 것이 자동 입력 기호뿐이면 Enter로 끝난다', async ({
  page,
}) => {
  // f0 (1 x2 )3 ;4 ↵5 {6 ↵7 들여쓰기8-11 y12 ;13 ↵14 }15
  await startCode(page, 'f(x);\n{\n    y;\n}')
  const chars = page.locator('.char')

  await page.keyboard.type('f(')
  await expect(chars.nth(3)).toHaveAttribute('data-auto-closer')
  await expect(chars.nth(2)).toHaveAttribute('data-cursor')

  await page.keyboard.type('x;') // ')'를 건너뛴다
  await expect(chars.nth(3)).toHaveAttribute('data-state', 'skipped')
  await expect(chars.nth(4)).toHaveAttribute('data-state', 'correct')

  await page.keyboard.type('\n{\ny;\n')
  await expect(chars.nth(15)).toHaveAttribute('data-auto-closer')
  await expect(chars.nth(15)).toHaveAttribute('data-cursor')
  await expect(result(page)).toHaveCount(0)

  await page.keyboard.press('Enter')

  await expect(result(page).getByRole('definition').nth(1)).toHaveText('100%')
})

test('코드 글에서도 Esc 메뉴가 열리고 그만두면 부분 결과가 보인다', async ({ page }) => {
  await startCode(page)

  await page.keyboard.type('int main(void) {\nint')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('group', { name: '일시정지 메뉴' })).toBeVisible()
  await page.getByRole('button', { name: '그만두기' }).click()

  await expect(result(page)).toContainText('부분 결과')
})
