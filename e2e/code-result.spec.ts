import { expect, test } from '@playwright/test'
import { startWithText } from './practice-text'

test('코드 결과 화면은 자주 틀린 글자의 Enter와 공백을 이름으로 보여 주고 WPM이 없다', async ({
  page,
}) => {
  await startWithText(page, 'a b\ncd', 'c')
  await page.locator('.source').click()
  await expect(page.getByLabel('연습 입력')).toBeFocused()

  await page.keyboard.type('axbxcd') // 공백 자리와 Enter 자리에 'x'

  const result = page.getByRole('region', { name: '결과' })
  await expect(result.getByRole('term')).toHaveText(['타수', '정확도', '고친 오타', '시간'])
  await expect(result).not.toContainText('WPM')
  await expect(
    result.getByRole('region', { name: '자주 틀린 글자' }).getByRole('listitem'),
  ).toHaveText(['공백 1번', 'Enter 1번'])
})
