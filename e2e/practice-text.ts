import type { Page } from '@playwright/test'

/**
 * E2E에서 칠 고정 원문. 내장 글이 바뀌어도 테스트가 흔들리지 않도록 테스트 전용 시작 통로로 시작한다.
 * 받침, 도깨비불, 쉼표, 마침표가 고루 들어 있다.
 */
export const practiceText = '죽는 날까지 하늘을 우러러 한 점 부끄럼이 없기를, 잎새에 이는 바람에도 나는 괴로워했다.'

/**
 * 테스트 전용 시작 통로(`?text=원문&lang=언어`)로 페이지를 열어 고정 원문으로 판을 시작한다.
 * 이 통로는 E2E 빌드(`vite build --mode e2e`)에만 있다. 운영 빌드에는 없다.
 */
export async function startWithText(page: Page, text: string, lang?: string) {
  const params = new URLSearchParams({ text })
  if (lang) params.set('lang', lang)
  await page.goto(`/?${params}`)
  // 웹폰트가 로드되면 글자 너비를 다시 재어 줄이 다시 나뉜다. 줄을 읽기 전에 그 결과가 그려질 때까지 기다린다.
  await page.evaluate(async () => {
    await document.fonts.ready
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
  })
}

/** 페이지를 열고 고정 원문(practiceText)으로 판을 시작한다. */
export async function startWithPracticeText(page: Page) {
  await startWithText(page, practiceText)
}
