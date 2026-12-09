import { useEffect, useState } from 'react'
import {
  rememberTheme,
  showTheme,
  storedTheme,
  systemTheme,
  watchSystemTheme,
  type Theme,
} from './theme'
import { themeSwitchLabel } from './theme-switch-label'
import './ThemeSwitch.css'

/**
 * 밝은 테마와 어두운 테마를 바꾸는 단추. 위쪽 막대 오른쪽에 있다.
 * 고른 테마는 브라우저가 기억한다. 고른 적이 없으면 시스템 설정을 따른다.
 * 이름은 바뀔 테마를 알려 준다(어두운 테마일 때 "밝은 테마로 바꾸기").
 */
export function ThemeSwitch() {
  const [chosen, setChosen] = useState<Theme | null>(storedTheme)
  const [system, setSystem] = useState<Theme>(systemTheme)
  const theme = chosen ?? system
  const other: Theme = theme === 'dark' ? 'light' : 'dark'

  // 고른 적이 없는 동안에는 시스템 설정이 바뀌는 대로 따라간다.
  useEffect(() => watchSystemTheme(setSystem), [])
  // 기억한 테마를 화면에 적용한다. 대개는 index.html의 스크립트가 먼저 적어 둔다.
  useEffect(() => {
    if (chosen) showTheme(chosen)
  }, [chosen])

  const choose = () => {
    setChosen(other)
    rememberTheme(other)
  }

  return (
    <button
      type="button"
      className="theme-switch"
      // 판의 키 처리(Practice)가 막지 않아 키보드로 누를 수 있는 단추다.
      data-key-activatable=""
      aria-label={themeSwitchLabel(other)}
      onClick={choose}
    >
      {other === 'light' ? <SunIcon /> : <MoonIcon />}
    </button>
  )
}

/** 바꿀 테마가 밝은 테마일 때의 해 아이콘. 단추의 aria-label이 이름이므로 보조 기술에는 숨긴다. */
function SunIcon() {
  return (
    <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true" focusable="false">
      <circle cx="10" cy="10" r="3.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <path
        d="M10 2.5v2M10 15.5v2M2.5 10h2M15.5 10h2M4.7 4.7l1.4 1.4M13.9 13.9l1.4 1.4M4.7 15.3l1.4-1.4M13.9 6.1l1.4-1.4"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  )
}

/** 바꿀 테마가 어두운 테마일 때의 달 아이콘 */
function MoonIcon() {
  return (
    <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true" focusable="false">
      <path
        d="M16.5 11.6A6.8 6.8 0 0 1 8.4 3.5a6.8 6.8 0 1 0 8.1 8.1Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  )
}
