import { useId, useRef, type KeyboardEvent, type ReactNode } from 'react'
import {
  codeLanguages,
  isCodeLanguage,
  languageNames,
  proseLanguages,
  type CodeLanguage,
  type Language,
} from './language'
import './LanguageSelect.css'

/** 언어 탭에서 코드 언어를 묶은 탭의 값 */
const CODE = 'code'

type Tab = Exclude<Language, CodeLanguage> | typeof CODE

const TABS: readonly (readonly [Tab, string])[] = [
  ...proseLanguages.map((language) => [language, languageNames[language]] as const),
  [CODE, '코드'],
]

/**
 * 글 목록 서랍 위쪽의 언어 탭(한국어 / 영어 / 코드). 지금 치는 글의 언어가 골라져 있다.
 * 코드 글을 치고 있으면 그 아래에서 코드 언어(C / Java)를 고른다. '코드' 탭을 고르면 lastCodeLanguage가 된다.
 * ←→(Home, End)로 탭을 옮기면 그 탭이 바로 골라진다. 클릭, Enter, Space로도 고른다. Tab으로는 골라진 탭 하나에만 간다.
 * children(아무 글이나 시작과 글 카드 목록)은 코드 언어 선택 아래, 골라진 탭의 내용으로 놓인다.
 */
export function LanguageSelect({
  value,
  lastCodeLanguage,
  onChange,
  children,
}: {
  value: Language
  lastCodeLanguage: CodeLanguage
  onChange: (language: Language) => void
  children: ReactNode
}) {
  const id = useId()
  const selected: Tab = isCodeLanguage(value) ? CODE : value
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([])
  const radioRefs = useRef<Partial<Record<CodeLanguage, HTMLInputElement | null>>>({})

  const choose = (tab: Tab) => {
    if (tab !== selected) onChange(tab === CODE ? lastCodeLanguage : tab)
  }

  const moveFocus = (event: KeyboardEvent, index: number) => {
    const last = TABS.length - 1
    const next = {
      ArrowRight: index === last ? 0 : index + 1,
      ArrowLeft: index === 0 ? last : index - 1,
      Home: 0,
      End: last,
    }[event.key]
    if (next === undefined) return
    event.preventDefault()
    // 옮긴 탭을 바로 고른다. 그 언어의 목록이 곧장 보인다(C/Java 선택과 같다).
    choose(TABS[next]![0])
    tabRefs.current[next]?.focus()
  }

  /** C/Java 줄의 ←→는 코드 언어를 바꾼다. 끝에서는 반대쪽 끝으로 간다. */
  const moveCodeLanguage = (event: KeyboardEvent, current: CodeLanguage) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key]
    if (step === undefined) return
    event.preventDefault()
    const index = codeLanguages.indexOf(current)
    const next = codeLanguages[(index + step + codeLanguages.length) % codeLanguages.length]!
    onChange(next)
    radioRefs.current[next]?.focus()
  }

  return (
    <>
      <div className="language-tabs" role="tablist" aria-label="언어" data-drawer-row>
        {TABS.map(([tab, name], index) => (
          <button
            key={tab}
            ref={(element) => {
              tabRefs.current[index] = element
            }}
            id={`${id}-${tab}`}
            type="button"
            role="tab"
            aria-selected={tab === selected}
            aria-controls={`${id}-panel`}
            tabIndex={tab === selected ? 0 : -1}
            onClick={() => choose(tab)}
            onKeyDown={(event) => moveFocus(event, index)}
          >
            {name}
          </button>
        ))}
      </div>
      <div
        id={`${id}-panel`}
        className="language-panel"
        role="tabpanel"
        aria-labelledby={`${id}-${selected}`}
      >
        {isCodeLanguage(value) && (
          <fieldset
            className="code-language-select"
            role="radiogroup"
            aria-label="코드 언어"
            data-drawer-row
            onKeyDown={(event) => moveCodeLanguage(event, value)}
          >
            {codeLanguages.map((language) => (
              <label key={language}>
                <input
                  ref={(element) => {
                    radioRefs.current[language] = element
                  }}
                  type="radio"
                  name="code-language"
                  value={language}
                  checked={language === value}
                  onChange={() => onChange(language)}
                />
                {languageNames[language]}
              </label>
            ))}
          </fieldset>
        )}
        {children}
      </div>
    </>
  )
}
