import { useEffect, useReducer, useRef } from 'react'
import {
  applyInput,
  resultOf,
  startAttempt,
  type AttemptInput,
  type AttemptResult,
  type AttemptState,
} from './attempt'
import { attachInputAdapter } from './input-adapter'

interface TimedInput {
  readonly input: AttemptInput
  readonly at: number
}

function reduce(state: AttemptState, { input, at }: TimedInput): AttemptState {
  return applyInput(state, input, at)
}

/** 원문 하나로 판을 한 번 친다. 원문 위에 바로 치는 덮어쓰기형 화면이다. */
export function Practice({ source }: { source: string }) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [state, dispatch] = useReducer(reduce, source, startAttempt)

  useEffect(
    () => attachInputAdapter(inputRef.current!, (input) => dispatch({ input, at: Date.now() })),
    [],
  )

  return (
    <div className="practice">
      <p className="source" onClick={() => inputRef.current?.focus()}>
        {state.chars.map((char, i) => {
          // 조합 중 글자는 원문 글자 대신 그 자리에 그린다. 확정되면 원문 글자로 돌아간다.
          const composingHere = i === state.cursor && state.composingText !== ''
          return (
            <span
              key={i}
              className="char"
              data-state={char.status}
              data-cursor={i === state.cursor ? '' : undefined}
              data-composing={composingHere ? state.composingStatus : undefined}
            >
              {composingHere ? state.composingText : char.expected}
              {/* 틀린 글자 위에 실제로 친 글자를 작게 그린다. */}
              {char.status === 'incorrect' && <span className="typed">{char.typed}</span>}
            </span>
          )
        })}
      </p>
      {/* OS 입력기가 키 입력과 한글 조합을 받는 숨긴 입력란. 조합 중 글자만 남는다. */}
      <input
        ref={inputRef}
        className="hidden-input"
        aria-label="연습 입력"
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="off"
        spellCheck={false}
      />
      {state.finishedAt !== null && <Result result={resultOf(state)} />}
    </div>
  )
}

const percent = new Intl.NumberFormat('ko-KR', { style: 'percent', maximumFractionDigits: 1 })

function Result({ result }: { result: AttemptResult }) {
  return (
    <section className="result" aria-label="결과">
      <dl>
        <dt>타수</dt>
        <dd>{Math.round(result.keystrokesPerMinute)}</dd>
        <dt>정확도</dt>
        <dd>{percent.format(result.accuracy)}</dd>
      </dl>
    </section>
  )
}
