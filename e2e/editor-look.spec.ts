import { expect, test, type Locator } from '@playwright/test'
import { practiceText, startWithPracticeText, startWithText } from './practice-text'

const style = (locator: Locator, property: string) =>
  locator.evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), property)

test('화면 글자는 Pretendard 웹폰트로 그려지고, OFL 라이선스 파일이 함께 배포된다', async ({
  page,
}) => {
  await startWithPracticeText(page)

  await expect(page.getByRole('banner')).toHaveCSS('font-family', /Pretendard/)
  await expect(page.locator('.source')).toHaveCSS('font-family', /D2Coding/)
  const loaded = await page.evaluate(async () => {
    await document.fonts.ready
    return [...document.fonts].some((f) => f.family.includes('Pretendard') && f.status === 'loaded')
  })
  expect(loaded).toBe(true)

  const license = await page.request.get('./fonts/Pretendard-OFL.txt')
  expect(license.ok()).toBe(true)
  const text = await license.text()
  expect(text).toContain('Pretendard')
  expect(text).toContain('SIL OPEN FONT LICENSE Version 1.1')
})

test('위쪽 막대에 pilsa 이름, 아이콘과 글자가 있는 글 목록 버튼, 지금 글의 언어가 보인다', async ({
  page,
}) => {
  await startWithText(page, 'int x;', 'c')
  const banner = page.getByRole('banner')

  await expect(banner.getByText('pilsa')).toBeVisible()
  const listButton = banner.getByRole('button', { name: '글 목록' })
  await expect(listButton).toBeVisible()
  await expect(listButton.locator('svg')).toBeVisible()
  await expect(banner.getByRole('group', { name: '지금 글' })).toHaveText('C')
})

for (const [language, text] of [
  ['ko', practiceText],
  ['en', 'The quick brown fox.'],
  ['c', 'int main(void) {\n    return 0;\n}'],
] as const) {
  test(`${language} 글은 테두리 있는 판 안에 있고, 판 아래쪽에 상태 막대가 붙는다`, async ({
    page,
  }) => {
    await startWithText(page, text, language)
    const sheet = page.locator('.sheet')

    await expect(sheet.locator('.source')).toBeVisible()
    await expect(sheet).toHaveCSS('border-top-style', 'solid')
    await expect(sheet).toHaveCSS('box-shadow', 'none')
    await expect(sheet).toHaveCSS('background-image', 'none')

    const statusBar = sheet.getByRole('region', { name: '상태 막대' })
    await expect(statusBar.getByRole('term')).toHaveText(['타수', '정확도', '시간'])
    await expect(statusBar).toContainText('Esc')
    await expect(statusBar).toContainText('일시정지')
    // 상태 막대는 원문보다 아래, 판의 아래쪽 끝에 붙어 있다.
    const [sheetBox, sourceBox, barBox] = await Promise.all(
      [sheet, sheet.locator('.source'), statusBar].map((l) => l.boundingBox()),
    )
    expect(barBox!.y).toBeGreaterThanOrEqual(sourceBox!.y + sourceBox!.height)
    expect(Math.abs(barBox!.y + barBox!.height - (sheetBox!.y + sheetBox!.height))).toBeLessThan(2)
  })
}

test('상태 막대의 숫자는 폭이 같은 숫자로 그려진다', async ({ page }) => {
  await startWithPracticeText(page)

  const values = page.getByRole('region', { name: '상태 막대' }).getByRole('definition')
  for (const value of await values.all()) {
    await expect(value).toHaveCSS('font-variant-numeric', 'tabular-nums')
  }
})

test('글 목록 버튼과 서랍의 누르는 곳은 44px 이상이고, 키보드 초점은 2px 이상 테두리로 보인다', async ({
  page,
}) => {
  await startWithPracticeText(page)
  const listButton = page.getByRole('button', { name: '글 목록' })
  // 마우스로 누르기 전에 초점을 옮긴다. 숨긴 입력란에서 넘어온 초점은 키보드 초점으로 그려진다.
  await listButton.focus()
  await expect(listButton).toHaveCSS('outline-style', 'solid')
  expect(parseFloat(await style(listButton, 'outline-width'))).toBeGreaterThanOrEqual(2)

  await listButton.click()

  const drawer = page.getByRole('dialog', { name: '글 목록' })
  const targets = [
    listButton,
    drawer.getByRole('button', { name: '닫기' }),
    drawer.getByRole('tab', { name: '한국어' }),
    drawer.getByRole('button', { name: '아무 글이나 시작' }),
    drawer.getByRole('listitem').first().getByRole('button'),
  ]
  for (const target of targets) {
    const box = (await target.boundingBox())!
    expect(box.height).toBeGreaterThanOrEqual(44)
    expect(box.width).toBeGreaterThanOrEqual(44)
  }
})
