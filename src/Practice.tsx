import { useEffect, useMemo, useReducer, useRef, useState } from 'react'
import {
  applyInput,
  resultOf,
  startAttempt,
  type AttemptInput,
  type AttemptResult,
  type AttemptState,
} from './attempt'
import { attachInputAdapter } from './input-adapter'
import { breakLines, visibleLines } from './line-break'

interface TimedInput {
  readonly input: AttemptInput
  readonly at: number
}

function reduce(state: AttemptState, { input, at }: TimedInput): AttemptState {
  return applyInput(state, input, at)
}

interface CellWidths {
  /** 한글 등 넓은 글자 하나의 너비(px) */
  readonly wide: number
  /** 라틴 문자 등 좁은 글자 하나의 너비(px) */
  readonly narrow: number
  /** 원문이 들어가는 폭(px). 아직 재지 못했으면 0이다. */
  readonly container: number
}

const UNMEASURED: CellWidths = { wide: 0, narrow: 0, container: 0 }

function isWide(char: string): boolean {
  return char.codePointAt(0)! >= 0x1100
}

/** 원문 영역의 폭과 글자 너비를 재고, 창 크기가 바뀌면 다시 잰다. */
function useCellWidths(
  sourceRef: React.RefObject<HTMLElement | null>,
  probeRef: React.RefObject<HTMLElement | null>,
): CellWidths {
  const [widths, setWidths] = useState(UNMEASURED)
  useEffect(() => {
    const source = sourceRef.current!
    const probe = probeRef.current!
    const measure = () => {
      const [wide, narrow] = Array.from(probe.children, (el) => el.getBoundingClientRect().width)
      setWidths({ wide: wide!, narrow: narrow!, container: source.clientWidth })
    }
    measure()
    // 웹폰트가 늦게 로드되면 글자 너비가 달라지므로 로드 뒤에 다시 잰다.
    void document.fonts?.ready.then(measure)
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [sourceRef, probeRef])
  return widths
}

/** 원문 하나로 판을 한 번 친다. 원문 위에 바로 치는 덮어쓰기형 화면이다. */
export function Practice({ source, autoFocus = false }: { source: string; autoFocus?: boolean }) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [state, dispatch] = useReducer(reduce, source, startAttempt)

  const sourceRef = useRef<HTMLDivElement>(null)
  const probeRef = useRef<HTMLSpanElement>(null)
  const widths = useCellWidths(sourceRef, probeRef)

  // 글자를 재지 못했으면(폭 0) 나누지 않고 한 줄로 둔다.
  const lines = useMemo(() => {
    const measured = widths.container > 0 && widths.wide > 0
    return breakLines(
      source,
      measured ? widths.container : Infinity,
      (char) => (isWide(char) ? widths.wide : widths.narrow),
    )
  }, [source, widths])
  const cursorLine = Math.max(
    0,
    lines.findIndex(([, end]) => state.cursor < end),
  )
  const shown = visibleLines(state.cursor >= source.length ? lines.length - 1 : cursorLine, lines.length)

  useEffect(
    () => attachInputAdapter(inputRef.current!, (input) => dispatch({ input, at: Date.now() })),
    [],
  )

  return (
    <div className="practice">
      <div ref={sourceRef} className="source" onClick={() => inputRef.current?.focus()}>
        {shown.map((lineIndex) => {
          const [start, end] = lines[lineIndex]!
          return (
            <p key={lineIndex} className="line">
              {state.chars.slice(start, end).map((char, k) => {
                const i = start + k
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
                  </span>
                )
              })}
            </p>
          )
        })}
      </div>
      {/* 글자 너비를 재는 보이지 않는 견본. 원문과 같은 글꼴로 그린다. */}
      <span ref={probeRef} className="probe" aria-hidden="true">
        <span>가</span>
        <span>a</span>
      </span>
      {/* OS 입력기가 키 입력과 한글 조합을 받는 숨긴 입력란. 조합 중 글자만 남는다. */}
      <input
        ref={inputRef}
        className="hidden-input"
        aria-label="연습 입력"
        autoFocus={autoFocus}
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
