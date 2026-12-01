import { useEffect, useReducer, useRef } from 'react'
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
      const recorded = recordInput(timer, now)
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

/** 원문 하나로 판을 한 번 친다. 원문 위에 바로 치는 덮어쓰기형 화면이다. */
export function Practice({ source, clock = systemClock }: { source: string; clock?: Clock }) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [state, dispatch] = useReducer(reduce, source, (text) => start(text, clock.now()))
  const { attempt, timer, now } = state
  const finished = timer.stoppedAt !== null
  const paused = timer.pause !== null && !finished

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
      <p className="source">
        {attempt.chars.map((char, i) => {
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
