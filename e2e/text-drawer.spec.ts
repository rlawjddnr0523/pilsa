import { expect, test } from '@playwright/test'
import { builtinTexts } from '../src/builtin-texts'
import { startWithPracticeText } from './practice-text'

test('글 목록 서랍은 오른쪽에서 열려 연습 글 위를 덮고, 연습 글은 제자리에 있다', async ({ page }) => {
  await startWithPracticeText(page)
  const source = page.locator('.source')
  const before = (await source.boundingBox())!

  await page.getByRole('button', { name: '글 목록' }).click()

  const drawer = page.getByRole('dialog', { name: '글 목록' })
  await expect(drawer).toBeVisible()
  expect(await source.boundingBox()).toEqual(before)
  // 서랍 칸은 오른쪽에서 밀려 나오는 움직임이 끝나면 화면 오른쪽 끝에 붙어 있다.
  // 움직이는 동안의 위치는 화면 밖으로 밀려 있으므로 움직임이 끝난 뒤에 잰다.
  const drawerPanel = drawer.locator('.text-drawer')
  await drawerPanel.evaluate((element) =>
    Promise.all(element.getAnimations().map((animation) => animation.finished)),
  )
  const panel = (await drawerPanel.boundingBox())!
  const width = page.viewportSize()!.width
  expect(panel.x + panel.width).toBeCloseTo(width, 0)
})

test('서랍 바깥을 누르면 닫히고, 글을 고르면 그 글로 새 판이 시작되며 서랍이 닫힌다', async ({
  page,
}) => {
  await startWithPracticeText(page)
  const listButton = page.getByRole('button', { name: '글 목록' })
  const drawer = page.getByRole('dialog', { name: '글 목록' })

  await listButton.click()
  await page.mouse.click(10, 300)
  await expect(drawer).toHaveCount(0)
  await expect(listButton).toBeFocused()

  await listButton.click()
  const text = builtinTexts.at(-1)!
  await drawer.getByRole('button', { name: text.title }).click()

  await expect(drawer).toHaveCount(0)
  await expect(page.locator('.source')).toContainText(text.source.slice(0, 10))
})

test('서랍이 열리면 초점이 서랍 안에 들어가고, Tab으로 돌아도 서랍 밖으로 나가지 않는다', async ({
  page,
}) => {
  await startWithPracticeText(page)
  await page.getByRole('button', { name: '글 목록' }).click()
  const drawer = page.getByRole('dialog', { name: '글 목록' })
  const focusInDrawer = () =>
    drawer.evaluate((element) => element.contains(document.activeElement))

  // 골라진 언어 탭에 초점이 있다. 마우스로 열었으므로 아직 키보드 초점 테두리는 그리지 않는다.
  await expect(drawer.getByRole('tab', { name: '한국어' })).toBeFocused()

  // 키보드로 옮긴 초점은 2px 이상 테두리로 보인다.
  await page.keyboard.press('ArrowRight')
  const tab = drawer.getByRole('tab', { name: '영어' })
  await expect(tab).toBeFocused()
  await expect(tab).toHaveCSS('outline-style', 'solid')
  expect(parseFloat(await tab.evaluate((el) => getComputedStyle(el).outlineWidth))).toBeGreaterThanOrEqual(2)

  for (const key of ['Tab', 'Shift+Tab']) {
    for (let i = 0; i < builtinTexts.length + 5; i++) {
      await page.keyboard.press(key)
      expect(await focusInDrawer()).toBe(true)
    }
  }
})

test('움직임 줄이기를 켜면 서랍은 움직이지 않고 바로 나타난다', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await startWithPracticeText(page)

  await page.getByRole('button', { name: '글 목록' }).click()

  const panel = page.getByRole('dialog', { name: '글 목록' }).locator('.text-drawer')
  await expect(panel).toHaveCSS('animation-name', 'none')
})

test('움직임 줄이기를 켜지 않으면 서랍은 오른쪽에서 밀려 나온다', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await startWithPracticeText(page)

  await page.getByRole('button', { name: '글 목록' }).click()

  const panel = page.getByRole('dialog', { name: '글 목록' }).locator('.text-drawer')
  await expect(panel).not.toHaveCSS('animation-name', 'none')
})
