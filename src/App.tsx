import { useState } from 'react'
import './app.css'
import { PasteDialog } from './PasteDialog'
import { placeholderSource } from './placeholder-source'
import { Practice } from './Practice'

export function App() {
  const [source, setSource] = useState(placeholderSource)
  // 붙여넣을 때마다 새 판이 되도록 Practice를 새로 세우는 번호
  const [attemptNo, setAttemptNo] = useState(0)
  const [pasting, setPasting] = useState(false)

  return (
    <main>
      <button type="button" onClick={() => setPasting(true)}>
        글 붙여넣기
      </button>
      <Practice key={attemptNo} source={source} autoFocus={attemptNo > 0} />
      {pasting && (
        <PasteDialog
          onStart={(pasted) => {
            setSource(pasted)
            setAttemptNo((n) => n + 1)
            setPasting(false)
          }}
          onClose={() => setPasting(false)}
        />
      )}
    </main>
  )
}
