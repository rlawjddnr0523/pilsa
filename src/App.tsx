import { useMemo, useRef, useState } from 'react'
import { typoPairsIn, type AttemptResult } from './attempt'
import './theme.css'
import './app.css'
import { builtinCTexts } from './builtin-c-texts'
import { builtinEnglishTexts } from './builtin-english-texts'
import { builtinJavaTexts } from './builtin-java-texts'
import { builtinPythonTexts } from './builtin-python-texts'
import { builtinTexts, type BuiltinText } from './builtin-texts'
import {
  DEFAULT_CODE_LANGUAGE,
  DEFAULT_LANGUAGE,
  isCodeLanguage,
  type CodeLanguage,
  type Language,
} from './language'
import { LanguageSelect } from './LanguageSelect'
import { pickRandomTextIn, textsIn } from './pick-text'
import { codeSource, joinLines } from './reflow'
import { Practice } from './Practice'
import { TextDrawer } from './TextDrawer'
import { TextList } from './TextList'
import { TopBar } from './TopBar'
import type { TestEntry } from './test-entry'

/** 코드 언어별 내장 글. 코드 언어를 더하면 여기에 그 언어의 글이 있어야 한다. */
const builtinCodeTexts: Readonly<Record<CodeLanguage, readonly BuiltinText[]>> = {
  c: builtinCTexts,
  java: builtinJavaTexts,
  python: builtinPythonTexts,
}

/** 모든 언어의 내장 글. 목록과 무작위 선택은 여기서 고른 언어의 글만 쓴다. */
const allTexts: readonly BuiltinText[] = [
  ...builtinTexts,
  ...builtinEnglishTexts,
  ...Object.values(builtinCodeTexts).flat(),
]

interface Session {
  /** 지금 치는 글. key가 바뀌면 새 판이 시작된다. 내장 글이 아니면(테스트 전용 시작 통로) textId와 title은 null이다. */
  readonly current: {
    readonly key: string
    readonly source: string
    readonly textId: string | null
    readonly title: string | null
    readonly language: Language
  }
  /** 이번 세션에 마지막으로 고른 코드 언어. 고른 적이 없으면 C다. */
  readonly lastCodeLanguage: CodeLanguage
  /** 이번 세션에 입력을 시작한 내장 글의 id */
  readonly playedIds: ReadonlySet<string>
  /** 이번 세션에 끝나거나 그만둔 판의 결과. 메모리에만 둔다(ADR-0002). */
  readonly results: readonly AttemptResult[]
  /** 판마다 Practice를 새로 세우는 번호. 같은 글을 다시 골라도 새 판이 된다. */
  readonly serial: number
}

const emptySession: Session = {
  current: { key: '', source: '', textId: null, title: null, language: DEFAULT_LANGUAGE },
  lastCodeLanguage: DEFAULT_CODE_LANGUAGE,
  playedIds: new Set(),
  results: [],
  serial: 0,
}

/** 원문 하나로 새 판을 시작한다. 내장 글이 아니면(테스트 전용 시작 통로) id와 title은 null이다. */
function startText(
  text: {
    readonly id: string | null
    readonly title: string | null
    readonly source: string
    readonly language: Language
  },
  previous: Session,
): Session {
  const serial = previous.serial + 1
  return {
    ...previous,
    current: {
      key: `${text.id ?? 'test-entry'}-${serial}`,
      // 코드 글은 줄 구조를 유지해야 해서 이어 붙이지 않는다(ADR-0004).
      source: isCodeLanguage(text.language) ? codeSource(text.source) : joinLines(text.source),
      textId: text.id,
      title: text.title,
      language: text.language,
    },
    lastCodeLanguage: isCodeLanguage(text.language) ? text.language : previous.lastCodeLanguage,
    serial,
  }
}

/**
 * random은 [0, 1) 난수를 돌려주는 함수다. 테스트에서 주입한다.
 * testEntry가 있으면 무작위 대신 그 고정 원문으로 첫 판을 시작한다(테스트 전용 시작 통로).
 */
export function App({
  random = Math.random,
  testEntry = null,
}: {
  random?: () => number
  testEntry?: TestEntry | null
}) {
  const [session, setSession] = useState(() =>
    startText(
      testEntry
        ? { id: null, title: null, ...testEntry }
        : // 사이트를 열면 한국어 무작위 글로 시작한다.
          pickRandomTextIn(allTexts, 'ko', new Set(), random),
      emptySession,
    ),
  )
  const [listOpen, setListOpen] = useState(false)
  const listButtonRef = useRef<HTMLButtonElement>(null)
  /**
   * 서랍을 Esc 메뉴나 결과 화면에서 열었는지. 그렇게 열었으면 닫을 때 연 곳(Practice)이 초점을 되찾는다.
   * 서랍에서 언어를 바꾸면 새 Practice가 덮인 채 마운트되므로, 새 Practice도 알 수 있게 값으로 내려 준다.
   */
  const [openedFromPractice, setOpenedFromPractice] = useState(false)
  /** 지금 치는 글과 같은 언어의 결과에서 나온 오타 쌍 */
  const sessionTypoPairs = useMemo(
    () => typoPairsIn(session.results, session.current.language),
    [session.results, session.current.language],
  )

  const startNew = (text: BuiltinText) => setSession((previous) => startText(text, previous))
  const randomIn = (language: Language) =>
    pickRandomTextIn(allTexts, language, session.playedIds, random)
  /** 글을 골라 시작하면 서랍을 닫는다. 새 판이 연습 입력에 초점을 두어 바로 칠 수 있다. */
  const begin = (text: BuiltinText) => {
    startNew(text)
    setListOpen(false)
  }
  /**
   * 글을 고르지 않고 서랍을 닫는다(Esc, 바깥 누르기, 닫기 버튼). 초점은 연 곳으로 돌아간다.
   * 글 목록 버튼으로 열었으면 그 버튼이고, Esc 메뉴나 결과 화면에서 열었으면 Practice가 입력란으로 되찾는다.
   */
  const closeList = () => {
    setListOpen(false)
    if (!openedFromPractice) listButtonRef.current?.focus()
  }
  /** 지금 치는 글과 같은 언어의 무작위 글로 시작한다. */
  const beginRandom = () => begin(randomIn(session.current.language))
  /** 고른 언어의 무작위 글로 판을 새로 시작한다. 그 언어의 글을 고를 수 있게 목록은 열어 둔다. */
  const changeLanguage = (language: Language) => startNew(randomIn(language))

  /** 첫 유효 입력이 들어온 글이 내장 글이면 친 글로 센다. 내장 글이 아니면 세지 않는다. */
  const markPlayed = () => {
    setSession((previous) => {
      const { textId } = previous.current
      if (textId === null || previous.playedIds.has(textId)) return previous
      return { ...previous, playedIds: new Set(previous.playedIds).add(textId) }
    })
  }

  return (
    <>
      <TopBar
        title={session.current.title}
        language={session.current.language}
        listOpen={listOpen}
        listButtonRef={listButtonRef}
        onToggleList={() => {
          setOpenedFromPractice(false)
          setListOpen((open) => !open)
        }}
      />
      <main>
        <Practice
          key={session.current.key}
          source={session.current.source}
          textId={session.current.textId}
          language={session.current.language}
          sessionTypoPairs={sessionTypoPairs}
          onEnd={(result) =>
            setSession((previous) => ({ ...previous, results: [...previous.results, result] }))
          }
          onNext={beginRandom}
          onStart={markPlayed}
          covered={listOpen}
          listOpenedHere={openedFromPractice}
          onOpenList={() => {
            setOpenedFromPractice(true)
            setListOpen(true)
          }}
        />
      </main>
      {listOpen && (
        <TextDrawer onClose={closeList}>
          <LanguageSelect
            value={session.current.language}
            lastCodeLanguage={session.lastCodeLanguage}
            onChange={changeLanguage}
          >
            <TextList
              texts={textsIn(allTexts, session.current.language)}
              currentTextId={session.current.textId}
              onSelect={begin}
              onRandom={beginRandom}
            />
          </LanguageSelect>
        </TextDrawer>
      )}
    </>
  )
}
