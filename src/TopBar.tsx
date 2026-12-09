import type { RefObject } from 'react'
import { languageNames, type Language } from './language'
import { ThemeSwitch } from './ThemeSwitch'
import './TopBar.css'

/**
 * 화면 맨 위의 막대. 왼쪽에 사이트 이름과 글 목록 버튼, 가운데에 지금 글의 제목과 언어,
 * 오른쪽에 테마 스위치가 있다.
 * 내장 글이 아니면(테스트 전용 시작 통로) title은 null이고 언어만 보인다.
 */
export function TopBar({
  title,
  language,
  listOpen,
  listButtonRef,
  onToggleList,
}: {
  title: string | null
  language: Language
  listOpen: boolean
  /** 글 목록 버튼. 서랍이 닫히면 초점이 여기로 돌아온다. */
  listButtonRef?: RefObject<HTMLButtonElement | null>
  onToggleList: () => void
}) {
  return (
    <header className="top-bar">
      <div className="top-bar-start">
        <span className="top-bar-name">pilsa</span>
        <button
          ref={listButtonRef}
          type="button"
          className="top-bar-button"
          aria-label="글 목록"
          aria-haspopup="dialog"
          aria-expanded={listOpen}
          onClick={onToggleList}
        >
          <ListIcon />
          <span className="top-bar-button-text">글 목록</span>
        </button>
      </div>
      <div className="top-bar-current" role="group" aria-label="지금 글">
        {title !== null && <span className="top-bar-title">{title}</span>}
        <span className="top-bar-language">{languageNames[language]}</span>
      </div>
      <div className="top-bar-end">
        <ThemeSwitch />
      </div>
    </header>
  )
}

/** 글 목록 버튼의 줄 세 개 아이콘. 이름은 버튼의 aria-label이 맡으므로 보조 기술에는 숨긴다. */
function ListIcon() {
  return (
    <svg
      className="top-bar-icon"
      viewBox="0 0 20 20"
      width="20"
      height="20"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M3 5h14M3 10h14M3 15h9"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  )
}
