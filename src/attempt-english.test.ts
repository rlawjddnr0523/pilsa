import { describe, expect, test } from 'vitest'
import {
  applyInput,
  frequentJamo,
  resultOf,
  startAttempt,
  typoPairsIn,
  wordsPerMinute,
  type AttemptInput,
  type AttemptState,
  type ResultContext,
} from './attempt'

/** 영어 원문에서 판을 시작해 입력 이벤트를 차례로 넣는다. 이벤트마다 1초씩 흐른다. */
function play(source: string, events: AttemptInput[]): AttemptState {
  return events.reduce(
    (state, event, i) => applyInput(state, event, i * 1000),
    startAttempt(source, 'en'),
  )
}

const confirm = (text: string): AttemptInput => ({ type: 'confirm', text })
const compose = (text: string): AttemptInput => ({ type: 'compose', text })
const deleteChar: AttemptInput = { type: 'delete' }
const deleteWord: AttemptInput = { type: 'deleteWord' }

const statuses = (state: AttemptState) => state.chars.map((char) => char.status)

/** 실제로 친 시간만 정하고 나머지는 아무 값이나 둔 영어 결과 문맥 */
const at = (typingMs: number): ResultContext => ({
  textId: 'en-sample',
  language: 'en',
  typingMs,
  endedAt: 10_000,
})

describe('영어 판정', () => {
  test('맞게 친 글자는 확정되는 즉시 맞음이 된다', () => {
    expect(statuses(play('ab', [confirm('a')]))).toEqual(['correct', 'pending'])
  })

  test('소문자 자리의 대문자는 오타다', () => {
    expect(statuses(play('ab', [confirm('A')]))).toEqual(['incorrect', 'pending'])
  })

  test('대문자 자리의 소문자도 오타다', () => {
    expect(statuses(play('Ab', [confirm('a')]))).toEqual(['incorrect', 'pending'])
  })

  test('쉼표 자리에 다른 글자를 치면 오타다', () => {
    expect(statuses(play('a,b', [confirm('a.')]))).toEqual(['correct', 'incorrect', 'pending'])
  })

  test('공백 자리에 다른 글자를 치면 오타다', () => {
    expect(statuses(play('a b', [confirm('ab')]))).toEqual(['correct', 'incorrect', 'pending'])
  })

  test('틀린 글자에는 실제로 친 글자가 남는다', () => {
    expect(play('a,b', [confirm('a;')]).chars[1]!.typed).toBe(';')
  })
})

describe('조합 중 글자와 도깨비불이 없다', () => {
  test('영어 글자 입력은 조합 중 글자를 남기지 않고 바로 판정된다', () => {
    const state = play('ab', [confirm('a')])

    expect(state.composingText).toBe('')
    expect(state.composingStatus).toBe('neutral')
    expect(state.cursor).toBe(1)
  })

  test('조합 중 글자가 들어와도 목표 글자로 이어진다고 보지 않는다', () => {
    // 한국어라면 '하나'를 치는 중의 '한'은 도깨비불(중립)이지만, 영어 판에는 조합이 없다.
    expect(play('ab', [confirm('a'), compose('b')]).composingStatus).toBe('incorrect')
  })

  test('조합 중 글자가 비면 중립이다', () => {
    expect(play('ab', [confirm('a'), compose('b'), compose('')]).composingStatus).toBe('neutral')
  })
})

describe('오타 쌍', () => {
  test('오타 하나에서 (목표 글자, 실제로 친 글자) 하나를 만든다', () => {
    expect(play('a,b', [confirm('a.')]).typoPairs).toEqual([{ expectedJamo: ',', typedJamo: '.' }])
  })

  test('대문자와 소문자는 다른 글자다', () => {
    expect(play('ab', [confirm('A')]).typoPairs).toEqual([{ expectedJamo: 'a', typedJamo: 'A' }])
    expect(play('Ab', [confirm('a')]).typoPairs).toEqual([{ expectedJamo: 'A', typedJamo: 'a' }])
  })

  test('지운 오타의 쌍도 남는다', () => {
    const state = play('ab', [confirm('A'), deleteChar, confirm('a')])

    expect(state.typoPairs).toEqual([{ expectedJamo: 'a', typedJamo: 'A' }])
  })
})

describe('지우기와 고친 오타', () => {
  test('틀렸다가 지운 글자만 고친 오타로 센다', () => {
    const state = play('abc', [confirm('a'), confirm('x'), deleteChar, confirm('b'), deleteChar])

    expect(state.fixedTypoCount).toBe(1)
    expect(statuses(state)).toEqual(['correct', 'pending', 'pending'])
    expect(state.cursor).toBe(1)
  })

  test('단어 지우기는 원문의 직전 공백 이후를 지운다', () => {
    const state = play('Hello, World.', [confirm('Hello, Wor'), deleteWord])

    expect(state.cursor).toBe(7)
  })

  test('커서 바로 앞이 공백이면 그 공백과 앞 단어를 함께 지운다', () => {
    const state = play('Hello, World.', [confirm('Hello, '), deleteWord])

    expect(state.cursor).toBe(0)
  })

  test('단어 경계는 친 글이 아니라 원문에서 찾고, 지운 범위의 오타를 모두 센다', () => {
    // 공백을 빼먹고 'Hello,Wo'를 쳤다. 원문의 공백 뒤인 'W' 자리부터 지운다.
    const state = play('Hello, World.', [confirm('Hello,Wo'), deleteWord])

    expect(state.cursor).toBe(7)
    expect(statuses(state).slice(0, 7)).toEqual([
      ...Array(6).fill('correct'),
      'incorrect', // 공백 자리에 친 'W'
    ])
    expect(state.fixedTypoCount).toBe(1) // 'W' 자리의 'o'
  })
})

describe('결과', () => {
  test('맞게 친 글자 하나가 1타다. 공백과 문장부호도 1타이고 Shift는 세지 않는다', () => {
    const state = play('Hello, World.', [confirm('Hello, World.')])

    // 13타를 1분 동안 쳤다.
    expect(resultOf(state, at(60_000)).keystrokesPerMinute).toBeCloseTo(13)
  })

  test('대문자도 1타다', () => {
    expect(resultOf(play('A', [confirm('A')]), at(60_000)).keystrokesPerMinute).toBeCloseTo(1)
  })

  test('오타는 타수에 넣지 않는다', () => {
    const state = play('abc', [confirm('aBc')])

    expect(resultOf(state, at(60_000)).keystrokesPerMinute).toBeCloseTo(2)
  })

  test('정확도는 최종적으로 맞은 글자 수를 친 글자 수로 나눈 값이다', () => {
    const state = play('abcde', [confirm('aXcY'), deleteChar, confirm('d')])

    // 친 글자 4개 가운데 최종적으로 'X' 하나만 틀렸다. 아직 치지 않은 'e'는 세지 않는다.
    expect(resultOf(state, at(1_000)).accuracy).toBe(0.75)
  })

  test('결과에 담기는 언어 값이 영어다', () => {
    const state = play('ab', [confirm('ab')])

    expect(resultOf(state, at(1_000))).toMatchObject({ language: 'en', completed: true })
  })
})

describe('한/영 불일치', () => {
  test('첫 입력이 한글이면 그 입력은 무시되고 안내 신호만 내며 판은 시작하지 않는다', () => {
    const start = startAttempt('Hi', 'en')
    const state = applyInput(start, confirm('호'), 0)

    expect(state).toEqual({ ...start, scriptMismatch: true })
  })

  test('첫 입력의 한글 조합 중 글자도 무시되고 안내 신호를 낸다', () => {
    const start = startAttempt('Hi', 'en')
    const state = applyInput(start, compose('ㅗ'), 0)

    expect(state).toEqual({ ...start, scriptMismatch: true })
  })

  test('판 중간에 들어온 한글은 오타가 되고 안내 신호를 낸다', () => {
    const state = play('Hi', [confirm('H'), confirm('ㅑ')])

    expect(statuses(state)).toEqual(['correct', 'incorrect'])
    expect(state.scriptMismatch).toBe(true)
  })

  test('판 중간의 한글 조합 중 글자도 확정 전에 안내 신호를 낸다', () => {
    const state = play('Hi', [confirm('H'), compose('ㅑ')])

    expect(state.scriptMismatch).toBe(true)
    expect(state.composingStatus).toBe('incorrect')
  })

  test('불일치가 아닌 다음 입력이 들어오면 안내 신호가 사라진다', () => {
    expect(play('ab c', [confirm('ㅁ'), confirm('a')]).scriptMismatch).toBe(false)
    expect(play('ab c', [confirm('a'), confirm('ㅠ'), confirm(' ')]).scriptMismatch).toBe(false)
    expect(play('ab c', [confirm('a'), compose('ㅠ'), confirm(' ')]).scriptMismatch).toBe(false)
  })

  test.each([
    ['숫자', '6'],
    ['공백', ' '],
    ['문장부호', ':'],
  ])('%s 자리에서도 한글 입력은 불일치다', (_, target) => {
    const source = `a${target}`

    expect(play(source, [confirm('a'), compose('ㅁ')]).scriptMismatch).toBe(true)
    expect(play(source, [confirm('a'), confirm('ㅁ')]).scriptMismatch).toBe(true)
  })

  test('첫 목표 글자가 숫자여도 한글 첫 입력은 무시되고 판은 시작하지 않는다', () => {
    const start = startAttempt('3 cats', 'en')

    expect(applyInput(start, confirm('ㅁ'), 0)).toEqual({ ...start, scriptMismatch: true })
  })

  test('숫자, 공백, 문장부호를 잘못 친 라틴 입력은 불일치가 아니다', () => {
    expect(play('a 6:', [confirm('a'), confirm('x')]).scriptMismatch).toBe(false)
  })
})

describe('Caps Lock 안내', () => {
  test('Caps Lock이 켜진 채 들어온 입력은 안내 신호를 내고, 입력은 평소처럼 판정된다', () => {
    const state = play('Ab', [{ type: 'confirm', text: 'A', capsLock: true }])

    expect(state.capsLock).toBe(true)
    expect(statuses(state)).toEqual(['correct', 'pending'])
    expect(state.startedAt).toBe(0)
  })

  test('Caps Lock이 켜져 있어 틀린 대소문자는 오타다', () => {
    const state = play('ab', [{ type: 'confirm', text: 'A', capsLock: true }])

    expect(statuses(state)).toEqual(['incorrect', 'pending'])
  })

  test('Caps Lock이 꺼진 상태의 입력이 들어오면 안내 신호가 사라진다', () => {
    const state = play('abc', [
      { type: 'confirm', text: 'A', capsLock: true },
      { type: 'delete', capsLock: false },
    ])

    expect(state.capsLock).toBe(false)
  })

  test('Caps Lock 상태를 모르는 입력은 안내 신호를 바꾸지 않는다', () => {
    const state = play('abc', [{ type: 'confirm', text: 'A', capsLock: true }, confirm('b')])

    expect(state.capsLock).toBe(true)
  })

  test('무시된 첫 입력(한/영 불일치)도 Caps Lock 상태는 알린다', () => {
    const state = play('ab', [{ type: 'compose', text: 'ㅁ', capsLock: true }])

    expect(state.capsLock).toBe(true)
    expect(state.startedAt).toBeNull()
  })

  test('한국어 글에서는 Caps Lock 안내 신호를 내지 않는다', () => {
    const state = applyInput(startAttempt('가'), { type: 'confirm', text: '가', capsLock: true }, 0)

    expect(state.capsLock).toBe(false)
  })
})

describe('자주 틀린 글자', () => {
  const korean = resultOf(applyInput(startAttempt('가'), confirm('나'), 0), {
    ...at(1_000),
    language: 'ko',
  })
  const english = resultOf(play('Aa b', [confirm('aAxb')]), at(1_000))

  test('영어는 영어 결과의 오타 쌍만 모은다', () => {
    expect(frequentJamo(typoPairsIn([korean, english], 'en'), 5)).toEqual([
      { jamo: 'A', count: 1 },
      { jamo: 'a', count: 1 },
      { jamo: ' ', count: 1 },
    ])
  })

  test('한국어는 한국어 결과의 오타 쌍만 모은다', () => {
    expect(frequentJamo(typoPairsIn([english, korean], 'ko'), 5)).toEqual([{ jamo: 'ㄱ', count: 1 }])
  })

  test('같은 언어의 여러 결과를 합쳐 목표 글자별로 센다', () => {
    expect(frequentJamo(typoPairsIn([english, korean, english], 'en'), 1)).toEqual([
      { jamo: 'A', count: 2 },
    ])
  })
})

describe('WPM', () => {
  test('맞게 친 글자 수 ÷ 5 ÷ 실제로 친 시간(분)이다', () => {
    expect(wordsPerMinute(300, 60_000)).toBe(60)
    expect(wordsPerMinute(50, 30_000)).toBe(20)
  })

  test('실제로 친 시간이 없으면 0이다', () => {
    expect(wordsPerMinute(10, 0)).toBe(0)
  })
})
