import { useState } from 'react'
import './app.css'
import { builtinTexts, type BuiltinText } from './builtin-texts'
import { pickRandomText } from './pick-text'
import { Practice } from './Practice'
import { TextList } from './TextList'

interface Session {
  readonly current: BuiltinText
  /** 이번 세션에 시작한 글의 id */
  readonly playedIds: ReadonlySet<string>
}

function start(text: BuiltinText, playedIds: ReadonlySet<string>): Session {
  return { current: text, playedIds: new Set(playedIds).add(text.id) }
}

/** random은 [0, 1) 난수를 돌려주는 함수다. 테스트에서 주입한다. */
export function App({ random = Math.random }: { random?: () => number }) {
  const [session, setSession] = useState(() =>
    start(pickRandomText(builtinTexts, new Set(), random), new Set()),
  )
  const [listOpen, setListOpen] = useState(false)

  const begin = (text: BuiltinText) => {
    setSession((previous) => start(text, previous.playedIds))
    setListOpen(false)
  }

  return (
    <main>
      <button type="button" onClick={() => setListOpen((open) => !open)}>
        글 목록
      </button>
      {listOpen && (
        <TextList
          texts={builtinTexts}
          onSelect={begin}
          onRandom={() => begin(pickRandomText(builtinTexts, session.playedIds, random))}
        />
      )}
      <Practice key={session.current.id} source={session.current.source} />
    </main>
  )
}
