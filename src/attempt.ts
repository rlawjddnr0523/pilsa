// 판 엔진: 원문과 입력 이벤트를 받아 판 상태를 돌려주는 순수 모듈이다. 브라우저와 React를 모른다.
// 판(attempt)은 원문 하나를 처음부터 끝까지 치는 한 번의 시도다.

import { canLeadTo, countKeystrokes } from './hangul'
import { isScriptMismatch } from './script'

/** 입력 어댑터가 브라우저 이벤트를 바꿔 만든, 브라우저와 상관없는 입력. */
export type AttemptInput =
  /** 조합 중 글자가 바뀌었다. 빈 문자열이면 조합 중 글자가 없다. */
  | { readonly type: 'compose'; readonly text: string }
  /** 글자가 확정됐다. 한 번에 여러 글자가 확정될 수 있다. */
  | { readonly type: 'confirm'; readonly text: string }

export type CharStatus = 'pending' | 'correct' | 'incorrect'

/** 조합 중 글자의 판정. 중립(neutral)은 아직 목표 글자로 이어질 수 있다는 뜻이다. */
export type ComposingStatus = 'neutral' | 'incorrect'

export interface AttemptChar {
  /** 원문 글자 */
  readonly expected: string
  readonly status: CharStatus
}

export interface AttemptState {
  /** 원문 글자마다 하나씩 */
  readonly chars: readonly AttemptChar[]
  /** 다음에 확정될 글자의 위치. 지금까지 친 글자 수와 같다. */
  readonly cursor: number
  /** OS 입력기가 아직 확정하지 않은 글자. 커서 자리에 그려진다. 없으면 빈 문자열이다. */
  readonly composingText: string
  /** 조합 중 글자를 커서 자리의 글자와 그다음 글자에 견준 판정. 조합 중 글자가 없으면 중립이다. */
  readonly composingStatus: ComposingStatus
  /** 첫 입력 시각(ms). 아직 입력이 없으면 null이다. */
  readonly startedAt: number | null
  /** 마지막 글자가 확정된 시각(ms). 끝나지 않았으면 null이다. */
  readonly finishedAt: number | null
  /** 마지막 입력이 한/영 불일치였는지. 참이면 "한/영 전환을 확인하세요" 안내를 띄운다. */
  readonly scriptMismatch: boolean
}

/** 판 하나의 결과: 판이 끝났을 때의 측정값 묶음. */
export interface AttemptResult {
  /** 두벌식 기준으로 맞게 친 글자의 분당 타수 */
  readonly keystrokesPerMinute: number
  /** 친 글자 가운데 맞은 글자의 비율(0~1) */
  readonly accuracy: number
}

const NOT_COMPOSING = { composingText: '', composingStatus: 'neutral' } as const

export function startAttempt(source: string): AttemptState {
  return {
    chars: Array.from(source, (expected) => ({ expected, status: 'pending' })),
    cursor: 0,
    ...NOT_COMPOSING,
    startedAt: null,
    finishedAt: null,
    scriptMismatch: false,
  }
}

export function applyInput(state: AttemptState, event: AttemptInput, at: number): AttemptState {
  if (state.finishedAt !== null) return state
  const scriptMismatch = hasScriptMismatch(state, event.text)
  // 판의 첫 입력이 불일치면 입력을 무시하고 안내만 띄운다. 판은 시작하지 않는다.
  if (scriptMismatch && state.startedAt === null) return { ...state, scriptMismatch }
  const startedAt = state.startedAt ?? at
  if (event.type === 'compose') {
    const target = state.chars[state.cursor]?.expected ?? ''
    const next = state.chars[state.cursor + 1]?.expected
    const composingStatus = canLeadTo(event.text, target, next) ? 'neutral' : 'incorrect'
    return { ...state, composingText: event.text, composingStatus, startedAt, scriptMismatch }
  }

  const chars = [...state.chars]
  let cursor = state.cursor
  for (const typed of event.text) {
    if (cursor === chars.length) break
    const char = chars[cursor]!
    chars[cursor] = { ...char, status: typed === char.expected ? 'correct' : 'incorrect' }
    cursor++
  }
  return {
    ...state,
    ...NOT_COMPOSING,
    chars,
    cursor,
    startedAt,
    finishedAt: cursor === chars.length ? at : null,
    scriptMismatch,
  }
}

/** 입력된 글자 가운데 커서 자리부터 대응하는 원문 글자와 문자 체계가 다른 것이 있으면 참이다. */
function hasScriptMismatch(state: AttemptState, text: string): boolean {
  return Array.from(text).some((typed, k) => {
    const expected = state.chars[state.cursor + k]?.expected
    return expected !== undefined && isScriptMismatch(expected, typed)
  })
}

/** 판의 측정값. 판이 끝나기 전에 부르면 지금까지의 누적 값이다. typingMs는 실제로 친 시간(ms)이다. */
export function resultOf(state: AttemptState, typingMs: number): AttemptResult {
  const correct = state.chars.filter((char) => char.status === 'correct')
  const minutes = typingMs / 60_000
  const keystrokes = countKeystrokes(correct.map((char) => char.expected).join(''))
  return {
    keystrokesPerMinute: minutes > 0 ? keystrokes / minutes : 0,
    accuracy: state.cursor > 0 ? correct.length / state.cursor : 0,
  }
}
