/**
 * 테마 고르기와 기억. 색 값은 theme.css가 정하고, 여기서는 어느 테마를 쓸지만 정한다.
 * 고른 테마는 `<html data-theme>`에 적고 localStorage에 기억한다. 테마는 판 결과가 아니라 설정이므로
 * 결과를 저장하지 않는 ADR-0002와 부딪히지 않는다.
 * 고른 적이 없으면 data-theme를 비워 두고 theme.css가 시스템 설정(prefers-color-scheme)을 따른다.
 * 페이지가 그려지기 전에 기억한 테마를 적는 일은 index.html의 스크립트가 맡는다. 키 이름과 값을 맞춰 둔다.
 */

export type Theme = 'light' | 'dark'

/** 기억한 테마를 담는 localStorage 키. index.html의 스크립트와 같아야 한다. */
export const THEME_STORAGE_KEY = 'pilsa-theme'

/** 시스템이 밝은 테마인지 묻는 미디어 쿼리 */
const LIGHT_QUERY = '(prefers-color-scheme: light)'

/** 저장소를 쓸 수 없는 곳(개인정보 보호 모드 등)에서는 기억하지 않을 뿐 동작은 막지 않는다. */
export function storedTheme(): Theme | null {
  try {
    const value = localStorage.getItem(THEME_STORAGE_KEY)
    return value === 'light' || value === 'dark' ? value : null
  } catch {
    return null
  }
}

export function rememberTheme(theme: Theme): void {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme)
  } catch {
    // 저장소를 쓸 수 없으면 이번 방문에만 적용된다.
  }
}

/** 시스템 설정의 테마. 어두운 테마가 기본이므로 알 수 없으면 어두운 테마다. */
export function systemTheme(): Theme {
  return window.matchMedia?.(LIGHT_QUERY).matches ? 'light' : 'dark'
}

/** 시스템 설정이 바뀔 때 알림을 받는다. 받기를 그만둘 함수를 돌려준다. */
export function watchSystemTheme(onChange: (theme: Theme) => void): () => void {
  const query = window.matchMedia?.(LIGHT_QUERY)
  if (!query) return () => {}
  const listener = () => onChange(systemTheme())
  query.addEventListener('change', listener)
  return () => query.removeEventListener('change', listener)
}

/** 고른 테마를 화면에 적용한다. */
export function showTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme
}
