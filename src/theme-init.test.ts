import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeEach, expect, test } from 'vitest'
import { THEME_STORAGE_KEY } from './theme'

/**
 * 페이지가 그려지기 전에 테마를 정하는 index.html의 인라인 스크립트.
 * React가 뜨기 전, <head>에서 실행되어 기억한 테마를 <html data-theme>에 적는다.
 */
function runPrePaintScript() {
  const html = readFileSync(resolve(process.cwd(), 'index.html'), 'utf8')
  const head = html.slice(0, html.indexOf('</head>'))
  const scripts = [...head.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((match) => match[1]!)
  expect(scripts).toHaveLength(1)
  new Function(scripts[0]!)()
}

beforeEach(() => {
  localStorage.clear()
  delete document.documentElement.dataset.theme
})

test.each(['light', 'dark'])('기억한 %s 테마를 첫 화면 전에 적는다', (theme) => {
  localStorage.setItem(THEME_STORAGE_KEY, theme)

  runPrePaintScript()

  expect(document.documentElement.dataset.theme).toBe(theme)
})

test('기억한 테마가 없으면 아무것도 적지 않아 시스템 설정을 따른다', () => {
  runPrePaintScript()

  expect(document.documentElement.dataset.theme).toBeUndefined()
})

test('기억한 값이 엉뚱하면 적지 않는다', () => {
  localStorage.setItem(THEME_STORAGE_KEY, 'purple')

  runPrePaintScript()

  expect(document.documentElement.dataset.theme).toBeUndefined()
})

test('저장소를 쓸 수 없어도 예외 없이 지나간다', () => {
  const real = Object.getOwnPropertyDescriptor(window, 'localStorage')!
  Object.defineProperty(window, 'localStorage', {
    configurable: true,
    get() {
      throw new DOMException('denied', 'SecurityError')
    },
  })
  try {
    expect(runPrePaintScript).not.toThrow()
  } finally {
    Object.defineProperty(window, 'localStorage', real)
  }

  expect(document.documentElement.dataset.theme).toBeUndefined()
})
