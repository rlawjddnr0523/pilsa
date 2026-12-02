import { useMemo, useState } from 'react'
import type { AttemptResult } from './attempt'
import './theme.css'
import './app.css'
import { builtinTexts, type BuiltinText } from './builtin-texts'
import { DEFAULT_LANGUAGE, type Language } from './language'
import { PasteDialog } from './PasteDialog'
import { pickRandomText } from './pick-text'
import { joinLines } from './reflow'
import { Practice } from './Practice'
import { TextList } from './TextList'

interface Session {
  /** 지금 치는 글. key가 바뀌면 새 판이 시작된다. 내장 글이 아니면 textId는 null이다. */
  readonly current: {
    readonly key: string
    readonly source: string
    readonly textId: string | null
    readonly language: Language
  }
  /** 이번 세션에 입력을 시작한 내장 글의 id */
  readonly playedIds: ReadonlySet<string>
  /** 이번 세션에 끝나거나 그만둔 판의 결과. 메모리에만 둔다(ADR-0002). */
  readonly results: readonly AttemptResult[]
  /** 판마다 Practice를 새로 세우는 번호. 같은 글을 다시 골라도 새 판이 된다. */
  readonly serial: number
}

const emptySession: Session = {
  current: { key: '', source: '', textId: null, language: DEFAULT_LANGUAGE },
  playedIds: new Set(),
  results: [],
  serial: 0,
}

/** 원문 하나로 새 판을 시작한다. 내장 글이 아니면 id는 null이다. */
function startText(
  text: { readonly id: string | null; readonly source: string; readonly language: Language },
  previous: Session,
): Session {
  const serial = previous.serial + 1
  return {
    ...previous,
    current: {
      key: `${text.id ?? 'paste'}-${serial}`,
      source: joinLines(text.source),
      textId: text.id,
      language: text.language,
    },
    serial,
  }
}

/** random은 [0, 1) 난수를 돌려주는 함수다. 테스트에서 주입한다. */
export function App({ random = Math.random }: { random?: () => number }) {
  const [session, setSession] = useState(() =>
    startText(pickRandomText(builtinTexts, new Set(), random), emptySession),
  )
  const [listOpen, setListOpen] = useState(false)
  const [pasting, setPasting] = useState(false)
  const sessionTypoPairs = useMemo(
    () => session.results.flatMap((result) => result.typoPairs),
    [session.results],
  )

  const begin = (text: BuiltinText) => {
    setSession((previous) => startText(text, previous))
    setListOpen(false)
  }
  const beginRandom = () => begin(pickRandomText(builtinTexts, session.playedIds, random))

  /** 첫 유효 입력이 들어온 글이 내장 글이면 친 글로 센다. 붙여넣은 글은 세지 않는다. */
  const markPlayed = () => {
    setSession((previous) => {
      const { textId } = previous.current
      if (textId === null || previous.playedIds.has(textId)) return previous
      return { ...previous, playedIds: new Set(previous.playedIds).add(textId) }
    })
  }

  return (
    <main>
      <button type="button" onClick={() => setListOpen((open) => !open)}>
        글 목록
      </button>
      <button type="button" onClick={() => setPasting(true)}>
        글 붙여넣기
      </button>
      {listOpen && (
        <TextList
          texts={builtinTexts}
          onSelect={begin}
          onRandom={beginRandom}
        />
      )}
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
      />
      {pasting && (
        <PasteDialog
          onStart={(pasted) => {
            setSession((previous) =>
              startText({ id: null, source: pasted, language: DEFAULT_LANGUAGE }, previous),
            )
            setPasting(false)
          }}
          onClose={() => setPasting(false)}
        />
      )}
    </main>
  )
}
