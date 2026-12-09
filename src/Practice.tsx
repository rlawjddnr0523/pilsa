import { useEffect, useMemo, useReducer, useRef, useState } from 'react'
import {
  applyInput,
  correctCharCount,
  frequentJamo,
  resultOf,
  startAttempt,
  wordsPerMinute,
  type AttemptInput,
  type AttemptResult,
  type AttemptState,
  type JamoCount,
  type TypoPair,
} from './attempt'
import { systemClock, type Clock } from './clock'
import { attachInputAdapter } from './input-adapter'
import { DEFAULT_LANGUAGE, isCodeLanguage, type CodeLanguage, type Language } from './language'
import { formatPercent, formatTypingTime } from './metric-format'
import {
  breakLines,
  CODE_VISIBLE_LINE_COUNT,
  sourceLines,
  VISIBLE_LINE_COUNT,
  visibleLines,
} from './line-break'
import './Practice.css'
import './Result.css'
import { StatusBar } from './StatusBar'
import { syntaxColors } from './syntax-colors'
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

/** 상태 막대와 무입력 일시정지를 확인하는 간격(ms) */
const TICK_MS = 200

/** 결과 화면에 보여 줄 자주 틀린 자모(영어는 자주 틀린 글자)의 수 */
const FREQUENT_JAMO_LIMIT = 5

/** 언어에 따라 달라지는 결과 화면의 내용 */
interface ResultView {
  /** 목표별로 센 오타의 이름. 한국어는 자모, 영어와 코드 글은 글자를 센다. */
  readonly frequentTitle: string
  readonly showsWpm: boolean
}

const RESULT_BY_LANGUAGE: Readonly<Record<Exclude<Language, CodeLanguage>, ResultView>> = {
  ko: { frequentTitle: '자주 틀린 자모', showsWpm: false },
  en: { frequentTitle: '자주 틀린 글자', showsWpm: true },
}

/** 코드 글의 Enter 자리와 Enter 오타를 눈에 보이게 쓰는 기호 */
const ENTER_MARK = '↵'

/** 원문 글자나 친 글자를 화면에 그릴 모양. 줄바꿈은 보이지 않으므로 기호로 쓴다. */
function glyphOf(char: string): string {
  return char === '\n' ? ENTER_MARK : char
}

const CODE_RESULT: ResultView = { frequentTitle: '자주 틀린 글자', showsWpm: false }

function resultViewOf(language: Language): ResultView {
  return isCodeLanguage(language) ? CODE_RESULT : RESULT_BY_LANGUAGE[language]
}

interface PracticeState {
  /** 이 판의 원문. 처음부터 다시 할 때 쓴다. */
  readonly source: string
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

function start(source: string, language: Language, at: number): PracticeState {
  return { source, attempt: startAttempt(source, language), timer: initialTimer, now: at }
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
        ...state,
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
      return start(state.source, attempt.language, now)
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

interface PracticeProps {
  readonly source: string
  /** 내장 글의 id. 내장 글이 아니면(테스트 전용 시작 통로) null이다. */
  readonly textId?: string | null
  readonly language?: Language
  /** 이번 세션에 끝나거나 그만둔 같은 언어 판들의 오타 쌍. 자주 틀린 자모(글자)를 여기서 센다. */
  readonly sessionTypoPairs?: readonly TypoPair[]
  /** 판이 끝나거나 그만뒀을 때 결과를 받는다. 판마다 한 번 불린다. */
  readonly onEnd?: (result: AttemptResult) => void
  /** 결과 화면에서 Enter를 눌러 다음 무작위 글을 요청했다. */
  readonly onNext?: () => void
  /** 판의 첫 유효 입력이 들어온 뒤 불린다. 여러 번 불려도 문제없어야 한다. */
  readonly onStart?: () => void
  /**
   * 판이 글 목록 서랍에 덮여 있는지. 덮여 있는 동안은 판 입력을 받지 않는다.
   * 연습 입력에 초점을 두지 않고, 키와 클릭을 판의 것으로 받지 않는다.
   */
  readonly covered?: boolean
  readonly clock?: Clock
}

/**
 * 원문 하나로 판을 한 번 친다. 원문 위에 바로 치는 덮어쓰기형 화면이다.
 * 원문은 테두리 있는 판 안에 있고, 판 아래쪽에 상태 막대가 붙는다.
 * 한국어와 영어 글은 화면 폭에 맞춘 3줄을 보여 준다. 코드 글은 편집기처럼 원문의 줄 모양 그대로
 * 줄 번호를 붙여 15줄을 보여 주고 문법 색을 입힌다. 좁은 창에서 긴 코드 줄은 보기에만 접힌다.
 */
export function Practice({
  source,
  textId = null,
  language = DEFAULT_LANGUAGE,
  sessionTypoPairs = [],
  onEnd,
  onNext,
  onStart,
  covered = false,
  clock = systemClock,
}: PracticeProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [state, dispatch] = useReducer(reduce, source, (text) => start(text, language, clock.now()))
  const { attempt, timer, now } = state
  const finished = timer.stoppedAt !== null
  const started = attempt.startedAt !== null
  useEffect(() => {
    if (started) onStart?.()
  }, [started, onStart])
  const paused = timer.pause !== null && !finished
  const menuOpen = paused && timer.pause?.reason === 'menu'
  // 키 처리기는 한 번만 붙이므로, 바뀌는 값은 ref로 읽는다.
  const finishedRef = useRef(finished)
  const menuOpenRef = useRef(menuOpen)
  const onNextRef = useRef(onNext)
  const coveredRef = useRef(covered)
  useEffect(() => {
    finishedRef.current = finished
    menuOpenRef.current = menuOpen
    onNextRef.current = onNext
    coveredRef.current = covered
  })

  const sourceRef = useRef<HTMLDivElement>(null)
  const probeRef = useRef<HTMLSpanElement>(null)
  const widths = useCellWidths(sourceRef, probeRef)

  const code = isCodeLanguage(language)
  // 글자를 재지 못했으면(폭 0) 나누지 않고 한 줄로 둔다.
  const lines = useMemo(() => {
    if (code) return sourceLines(source)
    const measured = widths.container > 0 && widths.wide > 0
    return breakLines(
      source,
      measured ? widths.container : Infinity,
      (char) => (isWide(char) ? widths.wide : widths.narrow),
    )
  }, [code, source, widths])
  // 코드 글의 글자 위치마다의 문법 색. 다른 글에는 문법 색이 없다.
  const syntax = useMemo(
    () => (isCodeLanguage(language) ? syntaxColors(source, language) : undefined),
    [source, language],
  )
  const cursorLine = Math.max(
    0,
    lines.findIndex(([, end]) => attempt.cursor < end),
  )
  const shown = visibleLines(
    attempt.cursor >= source.length ? lines.length - 1 : cursorLine,
    lines.length,
    code ? CODE_VISIBLE_LINE_COUNT : VISIBLE_LINE_COUNT,
  )

  useEffect(() => {
    const input = inputRef.current!
    if (!coveredRef.current) input.focus()
    // Tab 다음 Enter를 기다리는 중인지. Tab만으로는 아무 일도 일어나지 않는다.
    let tabPressed = false
    // 지금 Tab 다음 Enter로 다시 시작할 수 있는지. 코드 글은 Enter가 판 입력이라, 치는 중에는 안 되고
    // Esc 메뉴가 열려 있을 때와 결과 화면에서만 된다.
    const canRestartByKeys = () => !code || finishedRef.current || menuOpenRef.current
    const detach = attachInputAdapter(
      input,
      (event) => {
        if (!coveredRef.current) dispatch({ type: 'input', input: event, at: clock.now() })
      },
      // 코드 글의 Enter는 판 입력이다. 결과 화면의 Enter와 다시 시작의 Enter는 아니다.
      {
        takesEnter: code
          ? () => !finishedRef.current && !(tabPressed && canRestartByKeys())
          : undefined,
      },
    )
    const stopTicking = clock.every(TICK_MS, () => dispatch({ type: 'tick', at: clock.now() }))

    const focusAndResume = () => {
      input.focus()
      dispatch({ type: 'resume', at: clock.now() })
    }
    // 다른 입력란이나 대화상자 안에서 누른 키는 건드리지 않는다.
    // 그 밖에는 단추에 포커스가 있어도 판의 키로 받는다.
    const onKeyDown = (event: KeyboardEvent) => {
      if (coveredRef.current || takesKeys(event.target, input)) return
      // 입력 어댑터가 먼저 받아 판 입력으로 바꾼 Enter인지. 그 Enter로 판이 끝나도 다음 글로 넘어가지 않는다.
      const typedEnter = event.key === 'Enter' && event.defaultPrevented
      // 단추를 누른 뒤 포커스가 단추에 남아 있어도 Enter나 Space가 그 단추를 다시 누르지 않게 막는다.
      if (isActivationKey(event) && isClickable(event.target)) event.preventDefault()
      const afterTab = tabPressed
      tabPressed = false
      // Cmd, Ctrl, Alt와 함께 누른 키는 단축키로 받지 않고 브라우저에 넘긴다.
      const shortcut = hasModifier(event) ? '' : event.key
      // 조합 중 글자를 확정하는 Enter는 입력기의 키다. 단축키로 받지 않는다.
      const enter = shortcut === 'Enter' && !isImeKey(event) && !typedEnter
      if (shortcut === 'Tab') {
        // 포커스가 다른 곳으로 옮겨 가지 않게 막는다.
        event.preventDefault()
        tabPressed = true
      } else if (enter && afterTab && canRestartByKeys()) {
        dispatch({ type: 'restart', at: clock.now() })
      } else if (enter && finishedRef.current && !event.repeat) {
        // 마지막 줄을 치며 눌린 채 반복되는 Enter는 다음 글을 부르지 않는다.
        onNextRef.current?.()
      } else if (shortcut === 'Escape') {
        dispatch({ type: 'escape', at: clock.now() })
      } else {
        focusAndResume()
      }
    }
    const onClick = (event: MouseEvent) => {
      if (coveredRef.current || handlesItself(event.target, input)) return
      focusAndResume()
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
  }, [clock, code])

  function onMenu(action: 'resume' | 'restart' | 'quit') {
    dispatch({ type: action, at: clock.now() })
    inputRef.current?.focus()
  }

  const result = resultOf(attempt, { textId, language, typingMs: typingMs(timer, now), endedAt: now })

  // 판이 끝나거나 그만두면 결과를 한 번 알린다. 같은 판을 두 번 알리지 않도록 알린 판 상태를 기억한다.
  // 입력 없이 그만둔 판은 결과를 만들지 않는다.
  const reportedRef = useRef<AttemptState | null>(null)
  useEffect(() => {
    if (!finished || !started || reportedRef.current === attempt) return
    reportedRef.current = attempt
    onEnd?.(result)
  })

  return (
    <div className="practice" data-paused={paused ? '' : undefined}>
      <div className="sheet">
        <div className="sheet-body">
          <div ref={sourceRef} className="source" data-code={code ? '' : undefined}>
            {shown.map((lineIndex) => {
              const [start, end] = lines[lineIndex]!
              return (
                // 줄 번호는 글자가 아니라 속성으로 두고 CSS가 그린다. 접힌 줄에는 번호가 더 붙지 않는다.
                <p key={lineIndex} className="line" data-line-number={code ? lineIndex + 1 : undefined}>
                  {attempt.chars.slice(start, end).map((char, k) => {
                    const i = start + k
                    // 조합 중 글자는 원문 글자 대신 그 자리에 그린다. 확정되면 원문 글자로 돌아간다.
                    const composingHere = i === attempt.cursor && attempt.composingText !== ''
                    return (
                      <span
                        key={i}
                        className="char"
                        data-state={char.status}
                        data-syntax={syntax?.[i]}
                        data-cursor={i === attempt.cursor ? '' : undefined}
                        data-auto-closer={char.autoCloser ? '' : undefined}
                        data-composing={composingHere ? attempt.composingStatus : undefined}
                      >
                        {/* 빈 줄의 줄바꿈은 치지 않으므로 아무것도 그리지 않는다. */}
                        {composingHere
                          ? attempt.composingText
                          : char.autoIndent && char.expected === '\n'
                            ? null
                            : glyphOf(char.expected)}
                        {/* 틀린 글자 위에 실제로 친 글자를 작게 그린다. */}
                        {char.status === 'incorrect' && (
                          <span className="typed">{glyphOf(char.typed!)}</span>
                        )}
                      </span>
                    )
                  })}
                </p>
              )
            })}
          </div>
        </div>
        <StatusBar result={result} showsPauseKey={!finished} />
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
      {!finished && (
        <div className="input-notices">
          {attempt.scriptMismatch && (
            <div className="script-mismatch" role="alert">
              한/영 전환을 확인하세요
            </div>
          )}
          {attempt.capsLock && (
            <div className="caps-lock" role="alert">
              Caps Lock이 켜져 있습니다
            </div>
          )}
        </div>
      )}
      {paused && (
        <div className="pause">
          <div className="pause-guide" role="status">
            클릭하거나 아무 키나 눌러 계속
          </div>
          {menuOpen && (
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
      {finished &&
        (started ? (
          <Result
            result={result}
            wpm={
              resultViewOf(result.language).showsWpm
                ? wordsPerMinute(correctCharCount(attempt), result.typingMs)
                : undefined
            }
            frequent={frequentJamo(sessionTypoPairs, FREQUENT_JAMO_LIMIT)}
          />
        ) : (
          <EmptyResult />
        ))}
    </div>
  )
}

/** Cmd, Ctrl, Alt와 함께 누른 키인지. 그런 키는 브라우저에 넘긴다. */
function hasModifier(event: KeyboardEvent): boolean {
  return event.metaKey || event.ctrlKey || event.altKey
}

/** 숨긴 입력란이 아니면서 스스로 클릭을 받는 곳(단추, 다른 입력란, 대화상자)이면 참이다. */
function handlesItself(target: EventTarget | null, input: HTMLInputElement): boolean {
  if (target === input || !(target instanceof Element)) return false
  return target.closest('button, a, input, textarea, select, dialog') !== null
}

/** 숨긴 입력란이 아니면서 스스로 키 입력을 받는 곳(다른 입력란, 대화상자)이면 참이다. */
function takesKeys(target: EventTarget | null, input: HTMLInputElement): boolean {
  if (target === input || !(target instanceof Element)) return false
  return target.closest('input, textarea, select, dialog, [contenteditable]') !== null
}

/**
 * 입력기가 조합에 쓰는 키인지. Safari는 조합을 확정한 키의 keydown을 compositionend 뒤에
 * isComposing 없이 keyCode 229로 보낸다.
 */
function isImeKey(event: KeyboardEvent): boolean {
  return event.isComposing || event.keyCode === 229
}

/** 단추나 링크처럼 Enter나 Space로 눌리는 곳이면 참이다. */
function isClickable(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest('button, a') !== null
}

/** 단추를 누르는 키(Enter, Space)인지 */
function isActivationKey(event: KeyboardEvent): boolean {
  return event.key === 'Enter' || event.key === ' '
}

/** 결과의 타수, 정확도, 고친 오타 수, 실제로 친 시간을 이름과 값의 목록으로 쓴다. wpm이 있으면 타수에 작게 덧붙인다. */
function Metrics({ result, wpm }: { result: AttemptResult; wpm?: number }) {
  const keystrokes = Math.round(result.keystrokesPerMinute)
  return (
    <dl>
      <dt>타수</dt>
      <dd>
        {wpm === undefined ? (
          keystrokes
        ) : (
          <>
            <span className="keystrokes">{keystrokes}</span>{' '}
            <small className="wpm">{Math.round(wpm)} WPM</small>
          </>
        )}
      </dd>
      <dt>정확도</dt>
      <dd>{formatPercent(result.accuracy)}</dd>
      <dt>고친 오타</dt>
      <dd>{result.fixedTypoCount}</dd>
      <dt>시간</dt>
      <dd>{formatTypingTime(result.typingMs)}</dd>
    </dl>
  )
}

/** 자주 틀린 자모(글자)를 화면에 쓴다. 공백과 코드 글의 Enter(줄바꿈)는 보이지 않으므로 이름으로 쓴다. */
function jamoLabel(jamo: string): string {
  if (jamo === ' ') return '공백'
  return jamo === '\n' ? 'Enter' : jamo
}

/** 입력 없이 그만둔 판의 결과 자리. 결과가 없다는 안내만 보여 준다. */
function EmptyResult() {
  return (
    <section className="result" aria-label="결과">
      <p>친 글자가 없어 결과가 없습니다</p>
      <p className="result-guide">Enter 다음 글 · Tab, Enter 처음부터 다시</p>
    </section>
  )
}

/** 판이 끝나거나 그만뒀을 때의 결과 화면 */
function Result({
  result,
  wpm,
  frequent,
}: {
  result: AttemptResult
  /** 영어 결과에만 있다. */
  wpm?: number
  frequent: readonly JamoCount[]
}) {
  const { frequentTitle } = resultViewOf(result.language)
  return (
    <section className="result" aria-label="결과">
      {!result.completed && <p className="result-partial">부분 결과</p>}
      <div className="result-columns">
        <Metrics result={result} wpm={wpm} />
        {frequent.length > 0 && (
          <section className="frequent-jamo" aria-label={frequentTitle}>
            <h2>{frequentTitle}</h2>
            <ol>
              {frequent.map(({ jamo, count }) => (
                <li key={jamo}>
                  <span className="jamo">{jamoLabel(jamo)}</span> {count}번
                  {/* 막대는 눈으로 비교하는 보조 표시다. 글자와 횟수는 위에 글자로 있다. */}
                  <span
                    className="frequent-bar"
                    aria-hidden="true"
                    style={{ width: `${(count / frequent[0]!.count) * 100}%` }}
                  />
                </li>
              ))}
            </ol>
          </section>
        )}
      </div>
      <p className="result-guide">Enter 다음 글 · Tab, Enter 처음부터 다시</p>
    </section>
  )
}
