// 판 엔진: 원문과 입력 이벤트를 받아 판 상태를 돌려주는 순수 모듈이다. 브라우저와 React를 모른다.
// 판(attempt)은 원문 하나를 처음부터 끝까지 치는 한 번의 시도다.

import { autoClosePairs } from './auto-close'
import { charRulesOf, type CharRules } from './char-rules'
import { DEFAULT_LANGUAGE, isCodeLanguage, type Language } from './language'

/**
 * 입력 어댑터가 브라우저 이벤트를 바꿔 만든, 브라우저와 상관없는 입력.
 * capsLock은 입력이 들어올 때 Caps Lock이 켜져 있었는지다. 브라우저가 알려 주지 않았으면 없다.
 */
export type AttemptInput = (
  /** 조합 중 글자가 바뀌었다. 빈 문자열이면 조합 중 글자가 없다. */
  | { readonly type: 'compose'; readonly text: string }
  /** 글자가 확정됐다. 한 번에 여러 글자가 확정될 수 있다. */
  | { readonly type: 'confirm'; readonly text: string }
  /** 조합 중이 아닐 때 직전에 확정된 글자 하나를 지운다. */
  | { readonly type: 'delete' }
  /**
   * 조합 중이 아닐 때 원문의 직전 공백 이후를 지운다. 커서 바로 앞이 공백이면 그 공백과 앞 단어를 지운다.
   * 코드 글에서는 이름 하나 또는 이어진 기호 묶음 하나를 지운다.
   */
  | { readonly type: 'deleteWord' }
) & { readonly capsLock?: boolean }

/** 'skipped'는 코드 글에서 치지 않고 건너뛴 자동 입력 기호다. */
export type CharStatus = 'pending' | 'correct' | 'incorrect' | 'skipped'

/** 조합 중 글자의 판정. 중립(neutral)은 아직 목표 글자로 이어질 수 있다는 뜻이다. */
export type ComposingStatus = 'neutral' | 'incorrect'

export interface AttemptChar {
  /** 원문 글자 */
  readonly expected: string
  readonly status: CharStatus
  /** 이 자리에 실제로 확정된 글자. 아직 안 쳤으면 없다. */
  readonly typed?: string
  /** 코드 글의 자동 들여쓰기 자리(줄 앞 공백, 빈 줄). 치지 않고 넘어가며 상태는 'pending'으로 남는다. */
  readonly autoIndent?: true
  /** 코드 글에서 자동 닫힘 대상인 여는 기호 자리에만 있다. 이 기호를 맞게 치면 자동 입력 기호가 되는 짝 자리다. */
  readonly autoClose?: number
  /**
   * 지금 자동 입력 기호인지. 짝인 여는 기호가 맞게 쳐져 있고 이 자리를 아직 치지 않았거나('pending')
   * 건너뛰었으면('skipped') 참이다. 직접 치면 친 글자가 되어 없어진다.
   */
  readonly autoCloser?: true
}

/**
 * 오타 하나에서 나온 (목표 자모, 실제 자모) 쌍. 비어 있는 자리는 빈 문자열이다.
 * 영어는 자리별로 나누지 않고 (목표 글자, 실제로 친 글자) 하나를 같은 모양으로 담는다.
 */
export interface TypoPair {
  readonly expectedJamo: string
  readonly typedJamo: string
}

export interface AttemptState {
  /** 원문의 언어. 판 엔진은 이 값으로 언어별 글자 규칙을 고른다. */
  readonly language: Language
  /** 원문 글자마다 하나씩 */
  readonly chars: readonly AttemptChar[]
  /**
   * 다음에 확정될 글자의 위치. 한국어와 영어는 지금까지 친 글자 수와 같고,
   * 코드 글은 자동 들여쓰기와 건너뛴 자동 입력 기호만큼 앞선다.
   */
  readonly cursor: number
  /** OS 입력기가 아직 확정하지 않은 글자. 커서 자리에 그려진다. 없으면 빈 문자열이다. */
  readonly composingText: string
  /** 조합 중 글자를 커서 자리의 글자와 그다음 글자에 견준 판정. 조합 중 글자가 없으면 중립이다. */
  readonly composingStatus: ComposingStatus
  /** 틀렸다가 지운 글자 수. 지운 뒤 맞게 쳐도 줄지 않는다. */
  readonly fixedTypoCount: number
  /** 확정된 오타마다 나온 오타 쌍. 오타를 지워도 남는다. */
  readonly typoPairs: readonly TypoPair[]
  /** 첫 입력 시각(ms). 아직 입력이 없으면 null이다. */
  readonly startedAt: number | null
  /** 마지막 글자가 확정된 시각(ms). 끝나지 않았으면 null이다. */
  readonly finishedAt: number | null
  /** 마지막 입력이 한/영 불일치였는지. 참이면 "한/영 전환을 확인하세요" 안내를 띄운다. */
  readonly scriptMismatch: boolean
  /** 영어 글과 코드 글에서 마지막으로 Caps Lock 상태를 알린 입력 때 Caps Lock이 켜져 있었는지. 참이면 "Caps Lock이 켜져 있습니다" 안내를 띄운다. */
  readonly capsLock: boolean
}

/**
 * 판 하나의 결과: 판이 끝나거나 그만뒀을 때의 측정값 묶음. 나중에 저장할 수 있도록 직렬화 가능한 값만 담는다.
 * ADR-0002 참고.
 */
export interface AttemptResult {
  /** 내장 글의 id. 붙여넣은 글은 null이다. */
  readonly textId: string | null
  readonly language: Language
  /** 첫 입력 시각(ms). 입력 없이 그만뒀으면 null이다. */
  readonly startedAt: number | null
  /** 판이 끝나거나 그만둔 시각(ms) */
  readonly endedAt: number
  /** 실제로 친 시간(ms) */
  readonly typingMs: number
  /** 두벌식 기준으로 맞게 친 글자의 분당 타수 */
  readonly keystrokesPerMinute: number
  /** 친 글자 가운데 맞은 글자의 비율(0~1) */
  readonly accuracy: number
  readonly fixedTypoCount: number
  readonly typoPairs: readonly TypoPair[]
  /** 원문을 끝까지 쳤는지. 거짓이면 부분 결과다. */
  readonly completed: boolean
}

/** 판 상태 밖에서 정해지는 결과의 값: 어떤 글을 쳤는지와 시각 */
export interface ResultContext {
  readonly textId: string | null
  readonly language: Language
  /** 실제로 친 시간(ms). 타이머가 잰다. */
  readonly typingMs: number
  /** 판이 끝나거나 그만둔 시각(ms) */
  readonly endedAt: number
}

/** 자주 틀린 자모 하나와 틀린 횟수 */
export interface JamoCount {
  readonly jamo: string
  readonly count: number
}

const NOT_COMPOSING = { composingText: '', composingStatus: 'neutral' } as const

/** 아직 안 친 원문 글자 */
function pendingChar(expected: string): AttemptChar {
  return { expected, status: 'pending' }
}

/**
 * 친 것을 지운 원문 글자. 자동 들여쓰기와 자동 닫힘 짝 자리는 원문의 것이라 남는다.
 * 자동 입력 기호인지는 지운 뒤 refreshAutoClosers가 다시 정한다.
 */
function withoutInput({ expected, autoIndent, autoClose }: AttemptChar): AttemptChar {
  return {
    ...pendingChar(expected),
    ...(autoIndent && { autoIndent }),
    ...(autoClose !== undefined && { autoClose }),
  }
}

/**
 * 원문 글자마다 자동 들여쓰기 자리인지. 줄 앞 공백과 탭이 그렇고,
 * 빈 줄(공백만 있는 줄)은 줄바꿈까지 통째로 그렇다.
 */
function autoIndentPositions(source: string): boolean[] {
  return source.split('\n').flatMap((line, i, lines) => {
    const chars = Array.from(line)
    const indent = chars.findIndex((char) => char !== ' ' && char !== '\t')
    const blank = indent === -1
    const positions = chars.map((_, k) => blank || k < indent)
    if (i < lines.length - 1) positions.push(blank)
    return positions
  })
}

/** 원문 글자들. 코드 글은 자동 들여쓰기 자리와 자동 닫힘 대상인 여는 기호의 짝 자리를 표시해 둔다. */
function sourceChars(source: string, language: Language): AttemptChar[] {
  const chars = Array.from(source, pendingChar)
  if (!isCodeLanguage(language)) return chars
  const autoIndent = autoIndentPositions(source)
  const autoClose = autoClosePairs(source, language)
  return chars.map((char, i) => ({
    ...char,
    ...(autoIndent[i] && { autoIndent: true }),
    ...(autoClose.has(i) && { autoClose: autoClose.get(i)! }),
  }))
}

/** from 자리부터 처음 오는 칠 자리. 남은 칠 자리가 없으면 원문의 끝이다. */
function nextTypable(chars: readonly AttemptChar[], from: number): number {
  let i = from
  while (chars[i]?.autoIndent) i++
  return i
}

export function startAttempt(source: string, language: Language = DEFAULT_LANGUAGE): AttemptState {
  const chars = sourceChars(source, language)
  return {
    language,
    chars,
    cursor: nextTypable(chars, 0),
    ...NOT_COMPOSING,
    fixedTypoCount: 0,
    typoPairs: [],
    startedAt: null,
    finishedAt: null,
    scriptMismatch: false,
    capsLock: false,
  }
}

export function applyInput(state: AttemptState, event: AttemptInput, at: number): AttemptState {
  if (state.finishedAt !== null) return state
  return judge(withCapsLock(state, event.capsLock), event, at)
}

/**
 * Caps Lock 안내는 언어별 글자 규칙이 쓴다고 한 언어(영어 글과 코드 글)에서만 낸다.
 * 입력 자체는 Caps Lock과 상관없이 판정한다. 상태를 모르는 입력(undefined)은 안내를 바꾸지 않는다.
 */
function withCapsLock(state: AttemptState, capsLock: boolean | undefined): AttemptState {
  if (!charRulesOf(state.language).warnsCapsLock) return state
  if (capsLock === undefined || capsLock === state.capsLock) return state
  return { ...state, capsLock }
}

function judge(state: AttemptState, event: AttemptInput, at: number): AttemptState {
  if (event.type === 'delete') {
    return clearMismatch(deleteBack(state, previousTyped(state.chars, state.cursor)))
  }
  if (event.type === 'deleteWord') {
    const startOf = isCodeLanguage(state.language) ? tokenStart : wordStart
    return clearMismatch(deleteBack(state, startOf(state.chars, state.cursor)))
  }
  const scriptMismatch = hasScriptMismatch(state, event.text)
  // 판의 첫 입력이 불일치면 입력을 무시하고 안내만 띄운다. 판은 시작하지 않는다.
  if (scriptMismatch && state.startedAt === null) return { ...state, scriptMismatch }
  const startedAt = state.startedAt ?? at
  const rules = charRulesOf(state.language)
  if (event.type === 'compose') {
    const target = state.chars[state.cursor]?.expected ?? ''
    const next = state.chars[state.cursor + 1]?.expected
    const composingStatus = rules.composingStatus(event.text, target, next)
    return { ...state, composingText: event.text, composingStatus, startedAt, scriptMismatch }
  }

  const chars = [...state.chars]
  const typoPairs = [...state.typoPairs]
  let cursor = state.cursor
  for (const typed of event.text) {
    if (cursor === chars.length) break
    const landing = landingOf(chars, cursor, typed)
    for (let i = cursor; i < landing; i++) chars[i] = { ...chars[i]!, status: 'skipped' }
    cursor =
      landing === chars.length ? landing : confirmAt(chars, landing, typed, rules, typoPairs)
  }
  return {
    ...state,
    ...NOT_COMPOSING,
    chars,
    cursor,
    typoPairs,
    startedAt,
    finishedAt: cursor === chars.length ? at : null,
    scriptMismatch,
  }
}

/**
 * 입력 글자 typed가 확정될 자리. 커서가 자동 입력 기호에 있으면 그 기호를 친 것은 커서 자리,
 * 그 뒤에 처음 오는 자동 입력 기호가 아닌 자리의 글자를 친 것은 그 자리다(사이의 자동 입력 기호는 건너뛴다).
 * 남은 자리가 자동 입력 기호뿐이면 Enter는 원문의 끝이다(판이 끝난다). 둘 다 아니면 커서 자리의 오타다.
 */
function landingOf(chars: readonly AttemptChar[], cursor: number, typed: string): number {
  const char = chars[cursor]!
  if (!char.autoCloser || typed === char.expected) return cursor
  let next = cursor
  while (chars[next]?.autoCloser) next++
  const expected = next === chars.length ? '\n' : chars[next]!.expected
  return typed === expected ? next : cursor
}

/**
 * 원문 position 자리에 typed를 확정하고 다음 칠 자리를 돌려준다. 확정된 글자는 자동 입력 기호가 아니다.
 * 자동 닫힘 대상인 여는 기호를 맞게 쳤으면 짝 자리가 자동 입력 기호가 된다.
 */
function confirmAt(
  chars: AttemptChar[],
  position: number,
  typed: string,
  rules: CharRules,
  typoPairs: TypoPair[],
): number {
  const { autoCloser: _, ...char } = chars[position]!
  const correct = typed === char.expected
  if (!correct) typoPairs.push(...rules.typoPairsOf(char.expected, typed))
  chars[position] = { ...char, status: correct ? 'correct' : 'incorrect', typed }
  if (correct && char.autoClose !== undefined) {
    chars[char.autoClose] = { ...chars[char.autoClose]!, autoCloser: true }
  }
  return nextTypable(chars, position + 1)
}

/** 지우기 뒤에는 한/영 불일치 안내를 내린다. 지우기는 한/영 불일치가 아니다. */
function clearMismatch(state: AttemptState): AttemptState {
  return state.scriptMismatch ? { ...state, scriptMismatch: false } : state
}

/** 입력된 글자 가운데 커서 자리부터 대응하는 원문 글자와 문자 체계가 다른 것이 있으면 참이다. */
function hasScriptMismatch(state: AttemptState, text: string): boolean {
  const rules = charRulesOf(state.language)
  return Array.from(text).some((typed, k) => {
    const expected = state.chars[state.cursor + k]?.expected
    return expected !== undefined && rules.isScriptMismatch(expected, typed)
  })
}

/** 원문에서 end 앞 단어의 첫 위치. 단어 앞의 공백은 건너뛴다. 친 글이 아니라 원문으로 경계를 찾는다. */
function wordStart(chars: readonly AttemptChar[], end: number): number {
  let i = end
  while (i > 0 && chars[i - 1]!.expected === ' ') i--
  while (i > 0 && chars[i - 1]!.expected !== ' ') i--
  return i
}

type TokenKind = 'space' | 'name' | 'symbol'

/** 코드 원문 글자의 종류. 이름은 영문, 숫자, _로 이루어지고, 공백(줄바꿈 포함)이 아닌 나머지는 기호다. */
function tokenKind({ expected }: AttemptChar): TokenKind {
  if (/\s/.test(expected)) return 'space'
  return /\w/.test(expected) ? 'name' : 'symbol'
}

/**
 * 코드 원문에서 end 앞의 이름 하나 또는 이어진 기호 묶음 하나의 첫 위치. 그 앞의 공백, 줄바꿈,
 * 자동 들여쓰기는 건너뛴다. 친 글이 아니라 원문으로 경계를 찾는다.
 */
function tokenStart(chars: readonly AttemptChar[], end: number): number {
  let i = end
  while (i > 0 && tokenKind(chars[i - 1]!) === 'space') i--
  if (i === 0) return 0
  const kind = tokenKind(chars[i - 1]!)
  while (i > 0 && tokenKind(chars[i - 1]!) === kind) i--
  return i
}

/** end 앞에서 마지막으로 친 자리. 자동 들여쓰기 자리와 건너뛴 자동 입력 기호는 건너뛴다. 없으면 -1이다. */
function previousTyped(chars: readonly AttemptChar[], end: number): number {
  let i = end - 1
  while (i >= 0 && (chars[i]!.autoIndent || chars[i]!.status === 'skipped')) i--
  return i
}

/**
 * 커서 앞에서 from 자리까지 확정된 글자를 지우고 커서를 from 자리(자동 들여쓰기면 그 뒤 칠 자리)로 되돌린다.
 * from 바로 앞에 건너뛴 자동 입력 기호가 있으면 그것도 되돌려, 커서는 그 첫 자동 입력 기호에 온다.
 */
function deleteBack(state: AttemptState, from: number): AttemptState {
  let start = Math.max(from, 0)
  if (start >= state.cursor) return state
  while (start > 0 && state.chars[start - 1]!.status === 'skipped') start--
  const chars = [...state.chars]
  let fixedTypoCount = state.fixedTypoCount
  for (let i = start; i < state.cursor; i++) {
    if (chars[i]!.status === 'incorrect') fixedTypoCount++
    chars[i] = withoutInput(chars[i]!)
  }
  refreshAutoClosers(chars)
  return { ...state, chars, cursor: nextTypable(chars, start), fixedTypoCount }
}

/**
 * 자동 입력 기호 표시를 여는 기호의 상태에 맞춘다. 맞게 친 여는 기호의 짝 자리가 아직 치지 않았거나
 * 건너뛴 자리면 자동 입력 기호이고, 그 밖에는 아니다.
 */
function refreshAutoClosers(chars: AttemptChar[]): void {
  chars.forEach((opener) => {
    if (opener.autoClose === undefined) return
    const { autoCloser, ...closer } = chars[opener.autoClose]!
    const auto =
      opener.status === 'correct' && (closer.status === 'pending' || closer.status === 'skipped')
    if (auto !== (autoCloser === true)) {
      chars[opener.autoClose] = auto ? { ...closer, autoCloser: true } : closer
    }
  })
}

function correctChars(state: AttemptState): AttemptChar[] {
  return state.chars.filter((char) => char.status === 'correct')
}

/** 지금 맞게 쳐 둔 글자 수. WPM을 구하는 데 쓴다. */
export function correctCharCount(state: AttemptState): number {
  return correctChars(state).length
}

/** 판의 결과. 판이 끝나기 전에 부르면 지금까지의 누적 값이다. */
export function resultOf(state: AttemptState, context: ResultContext): AttemptResult {
  const correct = correctChars(state)
  // 친 글자는 판정이 난 자리다. 자동 들여쓰기 자리와 건너뛴 자동 입력 기호는 친 글자가 아니다.
  const typed = state.chars.filter(
    (char) => char.status === 'correct' || char.status === 'incorrect',
  ).length
  const minutes = context.typingMs / 60_000
  const keystrokes = charRulesOf(state.language).countKeystrokes(
    correct.map((char) => char.expected).join(''),
  )
  return {
    textId: context.textId,
    language: context.language,
    startedAt: state.startedAt,
    endedAt: context.endedAt,
    typingMs: context.typingMs,
    keystrokesPerMinute: minutes > 0 ? keystrokes / minutes : 0,
    accuracy: typed > 0 ? correct.length / typed : 0,
    fixedTypoCount: state.fixedTypoCount,
    typoPairs: state.typoPairs,
    completed: state.finishedAt !== null,
  }
}

/** 글자 5개를 단어 1개로 센 분당 단어 수. 값 = 맞게 친 글자 수 ÷ 5 ÷ 실제로 친 시간(분) */
export function wordsPerMinute(correctChars: number, typingMs: number): number {
  const minutes = typingMs / 60_000
  return minutes > 0 ? correctChars / 5 / minutes : 0
}

/**
 * 결과 가운데 language 언어의 것에서만 오타 쌍을 모은다.
 * 한국어의 오타 쌍은 자모, 영어와 코드 글의 오타 쌍은 글자라서 섞어 세지 않는다. C와 Java도 따로 센다.
 */
export function typoPairsIn(results: readonly AttemptResult[], language: Language): TypoPair[] {
  return results
    .filter((result) => result.language === language)
    .flatMap((result) => result.typoPairs)
}

/**
 * 오타 쌍을 목표 자모별로 세어 많이 틀린 자모부터 limit개를 돌려준다. 같은 횟수면 먼저 틀린 자모가 앞선다.
 * 목표 자모가 없는 쌍(원문에 없는 자모를 더 친 것)은 세지 않는다.
 * 영어와 코드 글의 오타 쌍은 목표 자리에 글자 하나를 담으므로, 목표 글자별로 센 자주 틀린 글자가 된다.
 */
export function frequentJamo(pairs: readonly TypoPair[], limit: number): JamoCount[] {
  const counts = new Map<string, number>()
  for (const { expectedJamo } of pairs) {
    if (expectedJamo !== '') counts.set(expectedJamo, (counts.get(expectedJamo) ?? 0) + 1)
  }
  return Array.from(counts, ([jamo, count]) => ({ jamo, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, limit)
}
