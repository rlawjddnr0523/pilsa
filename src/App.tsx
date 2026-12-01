import { useState } from 'react'
import './theme.css'
import './app.css'
import { builtinTexts, type BuiltinText } from './builtin-texts'
import { PasteDialog } from './PasteDialog'
import { pickRandomText } from './pick-text'
import { joinLines } from './reflow'
import { Practice } from './Practice'
import { TextList } from './TextList'

interface Session {
  /** 지금 치는 글. key가 바뀌면 새 판이 시작된다. */
  readonly current: { readonly key: string; readonly source: string }
  /** 이번 세션에 입력을 시작한 내장 글의 id */
  readonly playedIds: ReadonlySet<string>
}

function startBuiltin(text: BuiltinText, playedIds: ReadonlySet<string>): Session {
  return { current: { key: text.id, source: joinLines(text.source) }, playedIds }
}

/** random은 [0, 1) 난수를 돌려주는 함수다. 테스트에서 주입한다. */
export function App({ random = Math.random }: { random?: () => number }) {
  const [session, setSession] = useState(() =>
    startBuiltin(pickRandomText(builtinTexts, new Set(), random), new Set()),
  )
  const [listOpen, setListOpen] = useState(false)
  const [pasting, setPasting] = useState(false)
  // 붙여넣을 때마다 새 판이 되도록 Practice를 새로 세우는 번호
  const [pasteNo, setPasteNo] = useState(0)

  const begin = (text: BuiltinText) => {
    setSession((previous) => startBuiltin(text, previous.playedIds))
    setListOpen(false)
  }

  /** 첫 유효 입력이 들어온 글이 내장 글이면 친 글로 센다. 붙여넣은 글은 세지 않는다. */
  const markPlayed = () => {
    setSession((previous) => {
      const { key } = previous.current
      if (previous.playedIds.has(key) || !builtinTexts.some((text) => text.id === key)) return previous
      return { ...previous, playedIds: new Set(previous.playedIds).add(key) }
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
          onRandom={() => begin(pickRandomText(builtinTexts, session.playedIds, random))}
        />
      )}
      <Practice
        key={session.current.key}
        source={session.current.source}
        onStart={markPlayed}
      />
      {pasting && (
        <PasteDialog
          onStart={(pasted) => {
            setSession((previous) => ({
              ...previous,
              current: { key: `paste-${pasteNo}`, source: joinLines(pasted) },
            }))
            setPasteNo((n) => n + 1)
            setPasting(false)
          }}
          onClose={() => setPasting(false)}
        />
      )}
    </main>
  )
}
