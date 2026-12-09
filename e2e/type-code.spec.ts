import { expect, test, type Page } from '@playwright/test'
import { builtinCTexts } from '../src/builtin-c-texts'
import { builtinJavaTexts } from '../src/builtin-java-texts'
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
  await startCode(page, 'ab')

  await page.keyboard.type('a\n') // 마지막 'b' 자리를 Enter로 틀려 끝낸다

  // 다음 글을 불렀다면 결과 화면이 사라지고 다른 원문이 보인다.
  await expect(result(page)).toBeVisible()
  // 끝의 '↵'는 'b' 위에 작게 그린, 틀리게 친 Enter다.
  await expect(page.locator('.line')).toHaveText(['ab↵'])
})

test('언어 탭에서 코드를 고르면 C 내장 글로 시작하고, Java로 바꾸고 결과에서 Enter로 다음 Java 글을 친다', async ({
  page,
}) => {
  // 글은 무작위로 고른다. 난수를 고정해 안 친 글의 첫 편이 나오게 한다.
  await page.addInitScript(() => {
    Math.random = () => 0
  })
  await page.goto('/')
  await page.getByRole('button', { name: '글 목록' }).click()
  const drawer = page.getByRole('dialog', { name: '글 목록' })
  await drawer.getByRole('tab', { name: '코드' }).click()

  const codeChoice = drawer.getByRole('radiogroup', { name: '코드 언어' })
  await expect(codeChoice.getByRole('radio', { name: 'C', exact: true })).toBeChecked()
  // 코드 글 카드는 길이를 줄 수로 보여준다.
  const lineCount = `${builtinCTexts[0]!.source.split('\n').length}줄`
  await expect(drawer.getByRole('listitem').first()).toContainText(lineCount)
  const firstLine = (source: string) => `${source.split('\n')[0]}↵`
  await expect(page.locator('.line').first()).toHaveText(firstLine(builtinCTexts[0]!.source))

  await codeChoice.getByRole('radio', { name: 'Java' }).check()

  await expect(page.locator('.line').first()).toHaveText(firstLine(builtinJavaTexts[0]!.source))
  await expect(drawer).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(drawer).toHaveCount(0)
  await page.locator('.source').click()

  await page.keyboard.type(builtinJavaTexts[0]!.source[0]!)
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: '그만두기' }).click()
  await expect(result(page)).toBeVisible()
  await page.keyboard.press('Enter')

  await expect(result(page)).toHaveCount(0)
  await expect(page.locator('.line').first()).toHaveText(firstLine(builtinJavaTexts[1]!.source))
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

test('코드 글은 글자 18px, 줄 간격 1.8배이고, 실제로 친 글자가 윗줄과 겹치지 않는다', async ({
  page,
}) => {
  await startCode(page, 'ab\ncd')
  const source = page.locator('.source')
  await expect(source).toHaveCSS('font-size', '18px')
  await expect(source).toHaveCSS('line-height', '32.4px')

  await page.keyboard.type('ab\nx') // 둘째 줄의 첫 글자를 틀린다

  const line = (await page.locator('.line').nth(1).boundingBox())!
  const typed = (await page.locator('.typed').boundingBox())!
  // 실제로 친 글자는 제 줄의 높이 안에 있다. 0.5px은 화면 좌표의 반올림 몫이다.
  expect(typed.y).toBeGreaterThanOrEqual(line.y - 0.5)
})

/** 'l1;'부터 'l<count>;'까지의 원문 */
const numbered = (count: number) => Array.from({ length: count }, (_, i) => `l${i + 1};`).join('\n')

const lineNumbers = (page: Page) =>
  page.locator('.line').evaluateAll((els) => els.map((el) => el.getAttribute('data-line-number')))

const range = (first: number, last: number) =>
  Array.from({ length: last - first + 1 }, (_, i) => String(first + i))

test('줄 번호가 보이고, 긴 글은 커서를 따라 올라가 끝에서는 마지막 15줄이 보인다', async ({
  page,
}) => {
  await startCode(page, numbered(20))

  expect(await lineNumbers(page)).toEqual(range(1, 15))
  // 줄 번호는 CSS가 속성 값을 그린다.
  const drawn = await page
    .locator('.line')
    .first()
    .evaluate((el) => getComputedStyle(el, '::before').content)
  expect(drawn).not.toBe('none')

  await page.keyboard.type(`${numbered(8)}\n`) // 커서가 9번째 줄로 간다
  expect(await lineNumbers(page)).toEqual(range(2, 16))

  await page.keyboard.type(numbered(20).slice(numbered(8).length + 1))
  await expect(result(page)).toBeVisible()
  expect(await lineNumbers(page)).toEqual(range(6, 20))
})

test('좁은 창에서는 긴 줄이 보기에만 접히고, 줄 번호와 Enter는 늘지 않는다', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 700 })
  const long = 'int total = first + second + third + fourth + fifth;'
  await startCode(page, `${long}\nx;`)
  const lines = page.locator('.line')

  await expect(lines).toHaveCount(2)
  const height = async (n: number) => (await lines.nth(n).boundingBox())!.height
  expect(await height(0)).toBeGreaterThan((await height(1)) * 1.5)
  // 접힌 줄이 화면 밖으로 넘치지 않는다.
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)

  await page.keyboard.type(`${long}\nx;`)

  await expect(result(page).getByRole('definition').nth(1)).toHaveText('100%')
})
