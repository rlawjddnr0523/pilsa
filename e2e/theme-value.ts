import type { Page } from '@playwright/test'
import { themeSwitchLabel } from '../src/theme-switch-label'

/**
 * 지금 테마의 색 값(src/theme.css의 CSS 변수)을 브라우저가 계산한 모양(rgb(…) 또는 rgba(…))으로 읽는다.
 * 테마 값이 바뀌어도 테스트가 따라가도록 색을 직접 쓰지 않고 이 값과 견준다.
 */
export function themeColor(page: Page, variable: `--${string}`): Promise<string> {
  return page.evaluate((name) => {
    const probe = document.createElement('div')
    probe.style.color = `var(${name})`
    document.body.append(probe)
    const color = getComputedStyle(probe).color
    probe.remove()
    return color
  }, variable)
}

/**
 * 위쪽 막대의 테마 스위치로 테마를 고른다. 지금 테마가 이미 그 테마면 아무것도 하지 않는다.
 * 스위치 이름은 바뀔 테마를 알려 주므로(어두운 테마일 때 "밝은 테마로 바꾸기") 그 이름의 단추가 있을 때만 누른다.
 */
export async function chooseTheme(page: Page, theme: 'light' | 'dark') {
  const toggle = page.getByRole('button', { name: themeSwitchLabel(theme) })
  if (await toggle.count()) await toggle.click()
}
