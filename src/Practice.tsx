import { useEffect, useId, useMemo, useReducer, useRef, useState } from 'react'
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
import { Cursor } from './Cursor'
import { useCoarsePointer } from './pointer'
import { StatusBar } from './StatusBar'
import { syntaxColors } from './syntax-colors'
import { TouchActions } from './TouchActions'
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

/** 마지막 입력에서 이만큼 지나면 커서가 깜빡이기 시작한다(ms). 상태 막대를 다시 그리는 간격만큼 늦을 수 있다. */
const CURSOR_BLINK_DELAY_MS = 500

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

/** Esc 메뉴의 선택지 */
type MenuAction = 'resume' | 'restart' | 'list' | 'quit'

const MENU_ITEMS: readonly { readonly action: MenuAction; readonly label: string }[] = [
  { action: 'resume', label: '이어 하기' },
  { action: 'restart', label: '처음부터 다시' },
  { action: 'list', label: '글 목록' },
  { action: 'quit', label: '그만두기' },
]

/** 글 목록을 열 길이 없으면(부르는 쪽이 onOpenList를 주지 않으면) 메뉴에 글 목록을 두지 않는다. */
function menuItemsOf(canOpenList: boolean) {
  return canOpenList ? MENU_ITEMS : MENU_ITEMS.filter(({ action }) => action !== 'list')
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
  /** 손가락 화면의 일시정지 버튼: 이미 메뉴가 열려 있으면 그대로 두고, 아니면 일시정지하며 메뉴를 연다. */
  | { readonly type: 'openMenu'; readonly at: number }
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
    case 'openMenu':
      return {
        ...state,
        timer: timer.pause?.reason === 'menu' ? timer : pause(timer, 'menu', now),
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
   * 연습 글이 글 목록 서랍에 덮여 있는지. 덮여 있는 동안은 판 입력을 받지 않는다.
   * 연습 입력에 초점을 두지 않고, 키와 클릭을 연습 글의 것으로 받지 않는다.
   */
  readonly covered?: boolean
  /**
   * 키보드로 글 목록 서랍을 열어 달라는 요청. Esc 메뉴의 "글 목록"과 결과 화면의 Esc가 부른다.
   * 서랍을 닫아 `covered`가 거짓으로 돌아오면 연습 입력으로 초점을 돌려, 열었던 메뉴나 결과 화면이 이어서 키를 받는다.
   * 없으면 메뉴에 글 목록이 없고 결과 화면의 Esc도 아무것도 열지 않는다.
   */
  readonly onOpenList?: () => void
  /**
   * 지금 덮고 있는 서랍을 이 연습 글(Esc 메뉴나 결과 화면)이 열었는지. 서랍에서 언어를 바꾸면
   * 새 연습 글이 덮인 채 마운트되는데, 이때도 서랍을 글 없이 닫으면 입력란이 초점을 되찾아야 한다.
   */
  readonly listOpenedHere?: boolean
  readonly clock?: Clock
}

/**
 * 원문 하나로 판을 한 번 친다. 원문 위에 바로 치는 덮어쓰기형 화면이다.
 * 원문은 글 틀 안에 있고, 글 틀 아래쪽에 상태 막대가 붙는다.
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
  onOpenList,
  listOpenedHere = false,
  clock = systemClock,
}: PracticeProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  /** 결과 창. 판이 끝나 있는 동안 키보드 초점은 입력란이 아니라 여기에 있다. */
  const resultRef = useRef<HTMLDivElement>(null)
  const coarse = useCoarsePointer()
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
  const onOpenListRef = useRef(onOpenList)
  // Esc 메뉴에서 골라진 항목의 위치. 메뉴를 열 때마다 이어 하기(0)로 돌아간다.
  const [selected, setSelected] = useState(0)
  const canOpenList = onOpenList !== undefined
  const menuItems = menuItemsOf(canOpenList)
  const menuId = useId()
  const menuItemsRef = useRef(menuItems)
  const selectedRef = useRef(selected)
  useEffect(() => {
    finishedRef.current = finished
    menuOpenRef.current = menuOpen
    onNextRef.current = onNext
    coveredRef.current = covered
    onOpenListRef.current = onOpenList
    menuItemsRef.current = menuItems
    selectedRef.current = selected
  })
  // 서랍을 열어 달라고 한 연습 글(Esc 메뉴나 결과 창)이 다시 덮여 있지 않게 되면(서랍을 글 없이 닫았으면) 초점을 돌려받는다.
  // 결과 창 상태이면 결과 창으로, 아니면 입력란으로 돌린다.
  const openedListRef = useRef(covered && listOpenedHere)
  useEffect(() => {
    if (covered || !openedListRef.current) return
    openedListRef.current = false
    ;(finishedRef.current ? resultRef.current : inputRef.current)?.focus()
  }, [covered])

  // 판이 끝나 결과 창이 뜨면 초점을 그 안으로 옮긴다. 키 처리는 문서 전체가 받으므로 창 자체가 초점을 받아도 된다.
  // 결과 창이 사라지며 판이 다시 시작되면(처음부터 다시) 입력란으로 옮긴다. 끝난 동안 입력란은 inert라 다시 그린 뒤에야 초점을 받는다.
  const wasFinishedRef = useRef(false)
  useEffect(() => {
    if (finished) {
      if (!coveredRef.current) resultRef.current?.focus()
    } else if (wasFinishedRef.current) {
      inputRef.current?.focus()
    }
    wasFinishedRef.current = finished
  }, [finished])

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
  // 진행률은 원문 전체 글자 가운데 커서 앞 글자의 비율이다. 고친 글자는 보지 않고 커서 위치만 본다.
  const progress =
    attempt.chars.length === 0 ? 0 : Math.floor((attempt.cursor / attempt.chars.length) * 100)
  // 커서가 있는 줄(다 치면 마지막 줄). 한국어와 영어 글은 이 줄만 크게 그린다.
  const currentLine = attempt.cursor >= source.length ? lines.length - 1 : cursorLine
  // 커서는 치는 동안 켜 두고, 손을 멈추면(치기 전 포함) 깜빡인다. 판이 끝나면 깜빡이지 않는다.
  const cursorBlinking =
    !finished && (timer.lastInputAt === null || now - timer.lastInputAt >= CURSOR_BLINK_DELAY_MS)
  const shown = visibleLines(
    currentLine,
    lines.length,
    code ? CODE_VISIBLE_LINE_COUNT : VISIBLE_LINE_COUNT,
  )

  // 입력 어댑터의 reset. 입력란이 붙어 있는 동안 효과가 채운다.
  const resetInputRef = useRef<() => void>(() => {})
  /**
   * 같은 글을 처음부터 다시 한다. 다시 시작하는 길(Tab 다음 Enter, Esc 메뉴, 처음부터 버튼, 결과 창)은 모두 이것을 부른다.
   * 아이폰 화면 키보드로 치던 낱말이 입력란에 남아 있으면 새 판의 첫 글자로 들어가므로 먼저 입력 어댑터를 비운다.
   */
  function restart() {
    resetInputRef.current()
    dispatch({ type: 'restart', at: clock.now() })
  }
  const restartRef = useRef(restart)
  useEffect(() => {
    restartRef.current = restart
  })

  /** 서랍을 열어 달라고 한다. 판은 일시정지든 결과 화면이든 그대로 두고, 서랍을 닫으면 초점이 돌아온다. */
  function openList() {
    openedListRef.current = true
    onOpenListRef.current?.()
  }

  // 아래 세 핸들러는 TouchActions의 단추로만 불리고, 서랍이 덮고 있는 동안(covered) 그 단추는 disabled라 눌리지 않는다.
  // 그래서 여기서는 covered를 다시 검사하지 않는다.
  /** 손가락 화면의 일시정지 버튼. Esc처럼 메뉴를 연다. 메뉴를 새로 열 때는 이어 하기가 골라져 있다. */
  function openMenuByTouch() {
    if (!menuOpen) setSelected(0)
    dispatch({ type: 'openMenu', at: clock.now() })
  }
  /** 손가락 화면의 처음부터(다시) 버튼. Esc 메뉴의 "처음부터 다시"와 Tab, Enter와 같다. */
  function restartByTouch() {
    restart()
    // 결과 창에서 다시 시작하면 입력란은 inert라 지금 초점을 받지 못한다. 결과 창이 사라진 뒤 효과가 옮긴다.
    if (!finished) inputRef.current?.focus()
  }
  /** 손가락 화면의 다음 글 버튼. 결과 화면의 Enter와 같다. */
  function nextByTouch() {
    onNext?.()
  }
  const touchActions = coarse && (
    <TouchActions
      disabled={covered}
      actions={
        finished
          ? [
              { label: '다음 글', onPress: nextByTouch },
              { label: '처음부터 다시', onPress: restartByTouch },
            ]
          : [
              { label: '일시정지', onPress: openMenuByTouch },
              { label: '처음부터', onPress: restartByTouch },
            ]
      }
    />
  )

  function onMenu(action: MenuAction) {
    if (action === 'list') {
      // 판은 일시정지 그대로다. 초점은 서랍이 가져간다.
      openList()
      return
    }
    if (action === 'restart') restart()
    else dispatch({ type: action, at: clock.now() })
    inputRef.current?.focus()
  }
  /** 골라진 항목(위치)을 실행한다. */
  function runMenu(index: number) {
    onMenu(menuItemsRef.current[index]!.action)
  }
  const runMenuRef = useRef(runMenu)
  useEffect(() => {
    runMenuRef.current = runMenu
  })

  useEffect(() => {
    const input = inputRef.current!
    if (!coveredRef.current) input.focus()
    // Tab 다음 Enter를 기다리는 중인지. Tab만으로는 아무 일도 일어나지 않는다.
    let tabPressed = false
    // 지금 Tab 다음 Enter로 다시 시작할 수 있는지. 코드 글은 Enter가 판 입력이라, 치는 중에는 안 되고
    // Esc 메뉴가 열려 있을 때와 결과 화면에서만 된다.
    const canRestartByKeys = () => !code || finishedRef.current || menuOpenRef.current
    // 메뉴가 열려 있을 때의 Enter는 골라진 항목을 실행한다. 코드 글이어도 판 입력이 아니다.
    const adapter = attachInputAdapter(
      input,
      (event) => {
        if (!coveredRef.current) dispatch({ type: 'input', input: event, at: clock.now() })
      },
      // 코드 글의 Enter는 판 입력이다. 결과 화면의 Enter와 다시 시작의 Enter는 아니다.
      {
        takesEnter: code
          ? () =>
              !finishedRef.current && !menuOpenRef.current && !(tabPressed && canRestartByKeys())
          : undefined,
      },
    )
    resetInputRef.current = adapter.reset
    const stopTicking = clock.every(TICK_MS, () => dispatch({ type: 'tick', at: clock.now() }))

    // 판이 끝나 있으면 초점은 결과 창에, 아니면 입력란에 둔다.
    const focusPlay = () => (finishedRef.current ? resultRef.current : input)?.focus()
    const focusAndResume = () => {
      focusPlay()
      dispatch({ type: 'resume', at: clock.now() })
    }
    // 다른 입력란이나 대화상자 안에서 누른 키는 건드리지 않는다.
    // 그 밖에는 단추에 포커스가 있어도 판의 키로 받는다.
    // 마지막으로 포인터(마우스, 터치)를 눌러 초점을 받은 키 활성화 단추. 키보드로 초점을 옮긴 단추와 가르는 데 쓴다.
    let pointerPressed: Element | null = null
    const onPointerDown = (event: PointerEvent) => {
      pointerPressed = keyActivatable(event.target)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (coveredRef.current || takesKeys(event.target, input)) return
      // 키로 누를 수 있는 단추(테마 스위치)에 키보드 초점이 있으면 Enter와 Space는 그 단추의 것이다.
      // 막지 않고 초점도 옮기지 않는다(Space는 keyup에 눌리므로 초점이 남아 있어야 한다). 다음 글자 키부터 판으로 돌아간다.
      // 마우스로 누른 뒤 남은 초점이면 아래의 다른 단추와 똑같이 막고 판으로 돌려보낸다.
      const pressedByPointer = pointerPressed !== null && pointerPressed === keyActivatable(event.target)
      pointerPressed = null
      // 마우스로 누른 스위치에 남은 초점은 이 키에서 판으로 돌려보낸다. Tab은 초점을 옮기지 않으므로,
      // 돌려보내지 않으면 다음 Enter가 키보드로 초점을 옮긴 스위치의 Enter로 오해받아 스위치를 또 누른다.
      if (pressedByPointer) focusPlay()
      if (isActivationKey(event) && keyActivatable(event.target) && !pressedByPointer) {
        tabPressed = false
        return
      }
      // 입력 어댑터가 먼저 받아 판 입력으로 바꾼 Enter인지. 그 Enter로 판이 끝나도 다음 글로 넘어가지 않는다.
      const typedEnter = event.key === 'Enter' && event.defaultPrevented
      // 단추를 누른 뒤 포커스가 단추에 남아 있어도 Enter나 Space가 그 단추를 다시 누르지 않게 막는다.
      if (isActivationKey(event) && isClickable(event.target)) event.preventDefault()
      const afterTab = tabPressed
      tabPressed = false
      // Cmd, Ctrl, Alt와 함께 누른 키는 단축키로 받지 않고 브라우저에 넘긴다.
      const shortcut = hasShortcutModifier(event) ? '' : event.key
      // 조합 중 글자를 확정하는 Enter는 입력기의 키다. 단축키로 받지 않는다.
      const enter = shortcut === 'Enter' && !isImeKey(event) && !typedEnter
      if (shortcut === 'Tab') {
        // 포커스가 다른 곳으로 옮겨 가지 않게 막는다.
        event.preventDefault()
        tabPressed = true
      } else if (enter && afterTab && canRestartByKeys()) {
        restartRef.current()
      } else if (enter && finishedRef.current && !event.repeat) {
        // 마지막 줄을 치며 눌린 채 반복되는 Enter는 다음 글을 부르지 않는다.
        onNextRef.current?.()
      } else if (enter && menuOpenRef.current) {
        // 눌린 채 반복되는 Enter는 항목을 또 실행하지 않는다.
        event.preventDefault()
        if (!event.repeat) runMenuRef.current(selectedRef.current)
      } else if (
        (shortcut === 'ArrowLeft' ||
          shortcut === 'ArrowRight' ||
          shortcut === 'ArrowUp' ||
          shortcut === 'ArrowDown') &&
        menuOpenRef.current &&
        !isImeKey(event)
      ) {
        // 단추가 가로 한 줄이므로 →는 다음, ←는 이전 항목이다. ↓는 →와, ↑는 ←와 같다.
        event.preventDefault()
        const count = menuItemsRef.current.length
        const forward = shortcut === 'ArrowRight' || shortcut === 'ArrowDown'
        const step = forward ? 1 : count - 1
        setSelected((index) => (index + step) % count)
      } else if (shortcut === 'Escape') {
        if (finishedRef.current && onOpenListRef.current) {
          // 결과 화면의 Esc는 글 목록 서랍을 연다.
          openList()
        } else {
          // 메뉴를 새로 열 때는 이어 하기가 골라져 있다.
          if (!menuOpenRef.current) setSelected(0)
          dispatch({ type: 'escape', at: clock.now() })
        }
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

    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    document.addEventListener('click', onClick)
    document.addEventListener('visibilitychange', onVisibilityChange)
    input.addEventListener('blur', onBlur)
    return () => {
      adapter()
      resetInputRef.current = () => {}
      stopTicking()
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('click', onClick)
      document.removeEventListener('visibilitychange', onVisibilityChange)
      input.removeEventListener('blur', onBlur)
    }
  }, [clock, code])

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
      {coarse && code && (
        <p className="touch-code-notice">코드 연습은 실제 키보드에서 하세요</p>
      )}
      {/* 결과 창이 떠 있는 동안 뒤의 글 틀은 누를 수 없다. */}
      <div className="sheet" inert={finished}>
        <div className="sheet-body">
          <div ref={sourceRef} className="source" data-code={code ? '' : undefined}>
            {shown.map((lineIndex) => {
              const [start, end] = lines[lineIndex]!
              return (
                // 줄 번호는 글자가 아니라 속성으로 두고 CSS가 그린다. 접힌 줄에는 번호가 더 붙지 않는다.
                <p
                  key={lineIndex}
                  className="line"
                  data-line-number={code ? lineIndex + 1 : undefined}
                  data-current={!code && lineIndex === currentLine ? '' : undefined}
                >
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
            <Cursor
              sourceRef={sourceRef}
              afterComposing={attempt.composingText !== ''}
              blinking={cursorBlinking}
            />
          </div>
        </div>
        <div
          className="progress-bar"
          role="progressbar"
          aria-label="진행"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progress}
        >
          <div className="progress-bar-fill" style={{ width: `${progress}%` }} />
        </div>
        <StatusBar
          progress={progress}
          result={result}
          showsPauseKey={!finished && !coarse}
          actions={!finished ? touchActions || undefined : undefined}
        />
      </div>
      {/* 글자 너비를 재는 보이지 않는 견본. 원문과 같은 글꼴로 그린다. */}
      <span ref={probeRef} className="probe" aria-hidden="true">
        <span>가</span>
        <span>a</span>
      </span>
      {/* OS 입력기가 키 입력과 한글 조합을 받는 숨긴 입력란. 컴퓨터 키보드에서는 조합 중 글자만 남는다.
          조합 이벤트를 보내지 않는 아이폰 화면 키보드에서는 지금 치는 낱말이 남는다(입력 어댑터 참고). */}
      <input
        ref={inputRef}
        className="hidden-input"
        // 결과 창이 떠 있는 동안 보조 기술이 닿지 않게 한다. 다시 시작하면 효과가 초점을 돌려준다.
        inert={finished}
        aria-label="연습 입력"
        // 메뉴가 열려 있는 동안 초점은 이 입력란에 있으므로, 골라진 메뉴 항목을 보조 기술이 알 수 있게 가리킨다.
        aria-controls={menuOpen ? `${menuId}-menu` : undefined}
        aria-activedescendant={menuOpen ? `${menuId}-${menuItems[selected]!.action}` : undefined}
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
            <>
              <div id={`${menuId}-menu`} className="pause-menu" role="group" aria-label="일시정지 메뉴">
                {menuItems.map(({ action, label }, index) => (
                  <button
                    key={action}
                    id={`${menuId}-${action}`}
                    type="button"
                    // 골라진 항목. 초점은 입력란에 있으므로 이 표시가 초점 테두리를 대신한다.
                    aria-current={index === selected ? 'true' : undefined}
                    onClick={() => {
                      setSelected(index)
                      onMenu(action)
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {!coarse && (
                <p className="pause-menu-guide">
                  <kbd aria-label="왼쪽">←</kbd>
                  <kbd aria-label="오른쪽">→</kbd> 고르기 · <kbd>Enter</kbd> 실행
                </p>
              )}
            </>
          )}
        </div>
      )}
      {finished && (
        <ResultModal resultRef={resultRef}>
          {started ? (
            <Result
              result={result}
              wpm={
                resultViewOf(result.language).showsWpm
                  ? wordsPerMinute(correctCharCount(attempt), result.typingMs)
                  : undefined
              }
              frequent={frequentJamo(sessionTypoPairs, FREQUENT_JAMO_LIMIT)}
              canOpenList={canOpenList}
              touchActions={touchActions}
            />
          ) : (
            <EmptyResult canOpenList={canOpenList} touchActions={touchActions} />
          )}
        </ResultModal>
      )}
    </div>
  )
}

/** Cmd, Ctrl, Alt와 함께 누른 키인지. 그런 키는 브라우저에 넘긴다. */
function hasShortcutModifier(event: KeyboardEvent): boolean {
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

/** 키로 누를 수 있게 표시한 단추(data-key-activatable)면 그 단추를, 아니면 null을 돌려준다. */
function keyActivatable(target: EventTarget | null): Element | null {
  return target instanceof Element ? target.closest('[data-key-activatable]') : null
}

/** 단추를 누르는 키(Enter, Space)인지 */
function isActivationKey(event: KeyboardEvent): boolean {
  return event.key === 'Enter' || event.key === ' '
}

/** 결과의 타수(크게), 정확도, 고친 오타 수, 실제로 친 시간을 이름과 값의 목록으로 쓴다. wpm이 있으면 타수에 작게 덧붙인다. */
function Metrics({ result, wpm }: { result: AttemptResult; wpm?: number }) {
  const keystrokes = Math.round(result.keystrokesPerMinute)
  return (
    <dl>
      <dt>타수</dt>
      <dd>
        {/* 큰 타수는 언어와 상관없이 늘 크게 그린다. WPM은 영어 결과에만 작게 덧붙는다. */}
        <span className="keystrokes">{keystrokes}</span>
        {wpm !== undefined && (
          <>
            {' '}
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

/**
 * 판이 끝나거나 그만뒀을 때 연습 화면 위에 뜨는 결과 창. 뒤는 반투명 막으로 흐려진다.
 * 닫기 단추가 없고 막을 눌러도 닫히지 않는다. 키는 문서 전체가 받으므로(Enter 다음 글, Tab 다음 Enter 처음부터,
 * Esc 글 목록) 대화 상자 요소(`<dialog>`)를 쓰지 않는다. 그 요소 안의 키는 판이 건드리지 않는다.
 * 위쪽 막대가 쓸 수 있어야 하므로 `aria-modal`은 붙이지 않는다.
 */
function ResultModal({
  resultRef,
  children,
}: {
  resultRef: React.RefObject<HTMLDivElement | null>
  children: React.ReactNode
}) {
  const titleId = useId()
  return (
    <div className="result-layer">
      <div className="result-backdrop" data-testid="result-backdrop" />
      <div ref={resultRef} className="result" role="dialog" aria-labelledby={titleId} tabIndex={-1}>
        <h2 id={titleId} className="result-title">
          결과
        </h2>
        {children}
      </div>
    </div>
  )
}

/** 입력 없이 그만둔 판의 결과 자리. 결과가 없다는 안내만 보여 준다. */
function EmptyResult({
  canOpenList,
  touchActions,
}: {
  canOpenList: boolean
  touchActions: React.ReactNode
}) {
  return (
    <>
      <p>친 글자가 없어 결과가 없습니다</p>
      <ResultFooter canOpenList={canOpenList} touchActions={touchActions} />
    </>
  )
}

/** 판이 끝나거나 그만뒀을 때의 결과 내용 */
function Result({
  result,
  wpm,
  frequent,
  canOpenList,
  touchActions,
}: {
  result: AttemptResult
  /** 영어 결과에만 있다. */
  wpm?: number
  frequent: readonly JamoCount[]
  canOpenList: boolean
  /** 손가락 화면이면 키 안내 자리에 놓을 버튼 줄. 아니면 거짓이다. */
  touchActions: React.ReactNode
}) {
  const { frequentTitle } = resultViewOf(result.language)
  return (
    <>
      {!result.completed && <p className="result-partial">부분 결과</p>}
      <div className="result-columns">
        <Metrics result={result} wpm={wpm} />
        {frequent.length > 0 && (
          <section className="frequent-jamo" aria-label={frequentTitle}>
            <h3>{frequentTitle}</h3>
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
      <ResultFooter canOpenList={canOpenList} touchActions={touchActions} />
    </>
  )
}

/** 결과 아래. 손가락 화면이면 버튼 줄, 아니면 키 안내다. */
function ResultFooter({
  canOpenList,
  touchActions,
}: {
  canOpenList: boolean
  touchActions: React.ReactNode
}) {
  return touchActions || <ResultGuide canOpenList={canOpenList} />
}

/** 결과 아래의 키 안내. 글 목록을 열 길이 있을 때만 Esc 글 목록을 덧붙인다. */
function ResultGuide({ canOpenList }: { canOpenList: boolean }) {
  return (
    <p className="result-guide">
      <kbd>Enter</kbd> 다음 글 · <kbd>Tab</kbd>, <kbd>Enter</kbd> 처음부터 다시
      {canOpenList && (
        <>
          {' · '}
          <kbd>Esc</kbd> 글 목록
        </>
      )}
    </p>
  )
}
