import type { Page } from '@playwright/test'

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
