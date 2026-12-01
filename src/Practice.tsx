import { useEffect, useMemo, useReducer, useRef, useState } from 'react'
import {
  applyInput,
  resultOf,
  startAttempt,
  type AttemptInput,
  type AttemptResult,
  type AttemptState,
} from './attempt'
import { systemClock, type Clock } from './clock'
import { attachInputAdapter } from './input-adapter'
import { breakLines, visibleLines } from './line-break'
import {
  checkIdle,
  initialTimer,
  pause,
  recordInput,
  resume,
  stop,
  typingMs,
  type PauseReason,
  type TimerState,
} from './timer'

/** 실시간 지표와 무입력 일시정지를 확인하는 간격(ms) */
const TICK_MS = 200

interface PracticeState {
  readonly attempt: AttemptState
  readonly timer: TimerState
  /** 마지막으로 읽은 시각(ms). 화면은 이 시각을 기준으로 그린다. */
  readonly now: number
}

type Action =
  | { readonly type: 'input'; readonly input: AttemptInput; readonly at: number }
  | { readonly type: 'tick'; readonly at: number }
  | { readonly type: 'pause'; readonly reason: PauseReason; readonly at: number }
  /** Esc: 메뉴가 열려 있으면 이어 하고, 아니면 일시정지하며 메뉴를 연다. */
  | { readonly type: 'escape'; readonly at: number }
  | { readonly type: 'resume'; readonly at: number }
  | { readonly type: 'restart'; readonly at: number }
  | { readonly type: 'quit'; readonly at: number }

function start(source: string, at: number): PracticeState {
  return { attempt: startAttempt(source), timer: initialTimer, now: at }
}

function reduce(state: PracticeState, action: Action): PracticeState {
  const { attempt, timer } = state
  const now = action.at
  switch (action.type) {
    case 'input': {
      if (timer.stoppedAt !== null) return { ...state, now }
      const next = applyInput(attempt, action.input, now)
      // 판 엔진이 무시한 입력(첫 입력의 한/영 불일치)은 타이머를 시작하지 않는다.
      const recorded = next.startedAt === null ? timer : recordInput(timer, now)
      return {
        attempt: next,
        timer: next.finishedAt === null ? recorded : stop(recorded, now),
        now,
      }
    }
    case 'tick':
      return { ...state, timer: checkIdle(timer, now), now }
    case 'pause':
      return { ...state, timer: pause(timer, action.reason, now), now }
    case 'escape':
      return {
        ...state,
        timer: timer.pause?.reason === 'menu' ? resume(timer, now) : pause(timer, 'menu', now),
        now,
      }
    case 'resume':
      return { ...state, timer: resume(timer, now), now }
    case 'restart':
      return start(attempt.chars.map((char) => char.expected).join(''), now)
    case 'quit':
      return { ...state, timer: stop(timer, now), now }
  }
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
export function Practice({
  source,
  clock = systemClock,
  onStart,
}: {
  source: string
  clock?: Clock
  /** 판의 첫 유효 입력이 들어온 뒤 불린다. 여러 번 불려도 문제없어야 한다. */
  onStart?: () => void
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [state, dispatch] = useReducer(reduce, source, (text) => start(text, clock.now()))
  const { attempt, timer, now } = state
  const finished = timer.stoppedAt !== null
  const started = attempt.startedAt !== null
  useEffect(() => {
    if (started) onStart?.()
  }, [started, onStart])
  const paused = timer.pause !== null && !finished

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
    lines.findIndex(([, end]) => attempt.cursor < end),
  )
  const shown = visibleLines(
    attempt.cursor >= source.length ? lines.length - 1 : cursorLine,
    lines.length,
  )

  useEffect(() => {
    const input = inputRef.current!
    input.focus()
    const detach = attachInputAdapter(input, (event) =>
      dispatch({ type: 'input', input: event, at: clock.now() }),
    )
    const stopTicking = clock.every(TICK_MS, () => dispatch({ type: 'tick', at: clock.now() }))

    const focusAndResume = () => {
      input.focus()
      dispatch({ type: 'resume', at: clock.now() })
    }
    // 단추나 대화상자처럼 스스로 입력을 받는 곳은 건드리지 않는다.
    // 그 밖에는 어디를 누르든 입력란으로 돌아와 이어 한다.
    const onKeyDown = (event: KeyboardEvent) => {
      if (handlesItself(event.target, input)) return
      if (event.key === 'Escape') dispatch({ type: 'escape', at: clock.now() })
      else focusAndResume()
    }
    const onClick = (event: MouseEvent) => {
      if (!handlesItself(event.target, input)) focusAndResume()
    }
    const onBlur = () => dispatch({ type: 'pause', reason: 'blur', at: clock.now() })
    const onVisibilityChange = () => {
      if (document.hidden) onBlur()
    }

    document.addEventListener('keydown', onKeyDown)
    document.addEventListener('click', onClick)
    document.addEventListener('visibilitychange', onVisibilityChange)
    input.addEventListener('blur', onBlur)
    return () => {
      detach()
      stopTicking()
      document.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('click', onClick)
      document.removeEventListener('visibilitychange', onVisibilityChange)
      input.removeEventListener('blur', onBlur)
    }
  }, [clock])

  function onMenu(action: 'resume' | 'restart' | 'quit') {
    dispatch({ type: action, at: clock.now() })
    inputRef.current?.focus()
  }

  const elapsed = typingMs(timer, now)
  const result = resultOf(attempt, elapsed)

  return (
    <div className="practice" data-paused={paused ? '' : undefined}>
      <LiveMetrics result={result} typingMs={elapsed} />
      <div ref={sourceRef} className="source">
        {shown.map((lineIndex) => {
          const [start, end] = lines[lineIndex]!
          return (
            <p key={lineIndex} className="line">
              {attempt.chars.slice(start, end).map((char, k) => {
                const i = start + k
                // 조합 중 글자는 원문 글자 대신 그 자리에 그린다. 확정되면 원문 글자로 돌아간다.
                const composingHere = i === attempt.cursor && attempt.composingText !== ''
                return (
                  <span
                    key={i}
                    className="char"
                    data-state={char.status}
                    data-cursor={i === attempt.cursor ? '' : undefined}
                    data-composing={composingHere ? attempt.composingStatus : undefined}
                  >
                    {composingHere ? attempt.composingText : char.expected}
                    {/* 틀린 글자 위에 실제로 친 글자를 작게 그린다. */}
                    {char.status === 'incorrect' && <span className="typed">{char.typed}</span>}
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
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="off"
        spellCheck={false}
      />
      {attempt.scriptMismatch && (
        <div className="script-mismatch" role="alert">
          한/영 전환을 확인하세요
        </div>
      )}
      {paused && (
        <div className="pause">
          <div className="pause-guide" role="status">
            클릭하거나 아무 키나 눌러 계속
          </div>
          {timer.pause?.reason === 'menu' && (
            <div className="pause-menu" role="group" aria-label="일시정지 메뉴">
              <button type="button" onClick={() => onMenu('resume')}>
                이어 하기
              </button>
              <button type="button" onClick={() => onMenu('restart')}>
                처음부터 다시
              </button>
              <button type="button" onClick={() => onMenu('quit')}>
                그만두기
              </button>
            </div>
          )}
        </div>
      )}
      {finished && <Result result={result} />}
    </div>
  )
}

/** 숨긴 입력란이 아니면서 스스로 입력을 받는 곳(단추, 다른 입력란, 대화상자)이면 참이다. */
function handlesItself(target: EventTarget | null, input: HTMLInputElement): boolean {
  if (target === input || !(target instanceof Element)) return false
  return target.closest('button, a, input, textarea, select, dialog') !== null
}

const percent = new Intl.NumberFormat('ko-KR', { style: 'percent', maximumFractionDigits: 1 })

/** 실제로 친 시간을 분:초로 쓴다. */
function formatTypingTime(ms: number): string {
  const seconds = Math.floor(ms / 1000)
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

/** 치는 동안 작게 보이는 누적 평균 타수, 정확도, 실제로 친 시간 */
function LiveMetrics({ result, typingMs }: { result: AttemptResult; typingMs: number }) {
  return (
    <section className="live-metrics" aria-label="실시간 지표">
      <dl>
        <dt>타수</dt>
        <dd>{Math.round(result.keystrokesPerMinute)}</dd>
        <dt>정확도</dt>
        <dd>{percent.format(result.accuracy)}</dd>
        <dt>시간</dt>
        <dd>{formatTypingTime(typingMs)}</dd>
      </dl>
    </section>
  )
}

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
