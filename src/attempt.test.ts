import { describe, expect, test } from 'vitest'
import {
  applyInput,
  frequentJamo,
  resultOf,
  startAttempt,
  type AttemptInput,
  type AttemptState,
  type ResultContext,
} from './attempt'

/** 원문에서 판을 시작해 입력 이벤트를 차례로 넣는다. 이벤트마다 1초씩 흐른다. */
function play(source: string, events: AttemptInput[]): AttemptState {
  return events.reduce(
    (state, event, i) => applyInput(state, event, i * 1000),
    startAttempt(source),
  )
}

const confirm = (text: string): AttemptInput => ({ type: 'confirm', text })
const compose = (text: string): AttemptInput => ({ type: 'compose', text })
const deleteChar: AttemptInput = { type: 'delete' }
const deleteWord: AttemptInput = { type: 'deleteWord' }

const statuses = (state: AttemptState) => state.chars.map((char) => char.status)

describe('글자 확정', () => {
  test('확정된 글자가 원문 글자와 같으면 맞음이 되고 커서가 넘어간다', () => {
    const state = play('가나', [confirm('가')])

    expect(statuses(state)).toEqual(['correct', 'pending'])
    expect(state.cursor).toBe(1)
  })

  test('오타도 틀림으로 표시하고 커서를 넘긴다', () => {
    const state = play('가나', [confirm('거')])

    expect(statuses(state)).toEqual(['incorrect', 'pending'])
    expect(state.cursor).toBe(1)
  })

  test('틀린 글자에는 실제로 친 글자가 남는다', () => {
    const state = play('가나', [confirm('거'), confirm('나')])

    expect(state.chars.map((char) => char.typed)).toEqual(['거', '나'])
  })

  test('조합 갱신은 글자 상태와 커서를 바꾸지 않는다', () => {
    const state = play('한', [compose('ㅎ'), compose('하'), compose('한')])

    expect(statuses(state)).toEqual(['pending'])
    expect(state.cursor).toBe(0)
  })
})

describe('지우기', () => {
  test('직전에 확정된 글자를 지우고 커서를 되돌린다', () => {
    const state = play('가나다', [confirm('가'), confirm('너'), deleteChar])

    expect(statuses(state)).toEqual(['correct', 'pending', 'pending'])
    expect(state.chars[1]!.typed).toBeUndefined()
    expect(state.cursor).toBe(1)
  })

  test('처음 글자까지 되돌아갈 수 있고, 더 지우면 아무 일도 없다', () => {
    const state = play('가나다', [confirm('가'), confirm('나'), deleteChar, deleteChar, deleteChar])

    expect(statuses(state)).toEqual(['pending', 'pending', 'pending'])
    expect(state.cursor).toBe(0)
  })
})

describe('단어 지우기', () => {
  const source = '하늘을 우러러'

  test('원문의 직전 공백 이후를 지운다', () => {
    const state = play(source, [confirm('하늘을 우러'), deleteWord])

    expect(state.cursor).toBe(4)
    expect(statuses(state).slice(0, 4)).toEqual(['correct', 'correct', 'correct', 'correct'])
  })

  test('커서 바로 앞이 공백이면 그 공백과 앞 단어를 함께 지운다', () => {
    const state = play(source, [confirm('하늘을 '), deleteWord])

    expect(state.cursor).toBe(0)
  })

  test('단어 경계는 친 글이 아니라 원문에서 찾는다', () => {
    // 띄어쓰기를 빼먹고 '하늘을우러'를 쳤다. 원문의 공백 뒤인 '우' 자리부터 지운다.
    const state = play(source, [confirm('하늘을우러'), deleteWord])

    expect(state.cursor).toBe(4)
    expect(statuses(state).slice(0, 4)).toEqual(['correct', 'correct', 'correct', 'incorrect'])
  })

  test('지운 범위의 오타를 모두 고친 오타로 센다', () => {
    const state = play(source, [confirm('하늘을 오라'), deleteWord])

    expect(state.fixedTypoCount).toBe(2)
  })
})

describe('고친 오타', () => {
  test('틀렸다가 지운 글자만 센다', () => {
    const state = play('가나다라', [
      confirm('가'),
      confirm('너'),
      deleteChar, // 틀린 '너'를 지웠다
      confirm('나'),
      deleteChar, // 맞은 글자를 지운 것은 세지 않는다
      confirm('너'),
      deleteChar, // 같은 자리에서 또 틀렸다가 지웠다
      confirm('나'),
    ])

    expect(state.fixedTypoCount).toBe(2)
  })

  test('최종적으로 맞게 쳐도 고친 오타는 줄지 않는다', () => {
    const state = play('가나다', [confirm('거'), deleteChar, confirm('가')])

    expect(statuses(state)).toEqual(['correct', 'pending', 'pending'])
    expect(state.fixedTypoCount).toBe(1)
  })
})

describe('오타 쌍', () => {
  const pairsOf = (expected: string, typed: string) =>
    play(`${expected}끝`, [confirm(typed)]).typoPairs

  test('초성, 중성, 종성을 자리별로 견주어 틀린 자리마다 (목표 자모, 실제 자모)를 남긴다', () => {
    expect(pairsOf('는', '은')).toEqual([{ expectedJamo: 'ㄴ', typedJamo: 'ㅇ' }])
    expect(pairsOf('닭', '달')).toEqual([{ expectedJamo: 'ㄺ', typedJamo: 'ㄹ' }])
    expect(pairsOf('가', '너')).toEqual([
      { expectedJamo: 'ㄱ', typedJamo: 'ㄴ' },
      { expectedJamo: 'ㅏ', typedJamo: 'ㅓ' },
    ])
  })

  test('비어 있는 자리는 빈 문자열로 남긴다', () => {
    expect(pairsOf('가', '각')).toEqual([{ expectedJamo: '', typedJamo: 'ㄱ' }])
    expect(pairsOf('각', '가')).toEqual([{ expectedJamo: 'ㄱ', typedJamo: '' }])
  })

  test('한글 음절이 아닌 글자는 글자 전체를 한 자리로 본다', () => {
    expect(pairsOf(' ', '가')).toEqual([
      { expectedJamo: ' ', typedJamo: 'ㄱ' },
      { expectedJamo: '', typedJamo: 'ㅏ' },
    ])
    expect(pairsOf('.', ',')).toEqual([{ expectedJamo: '.', typedJamo: ',' }])
  })

  test('맞게 친 글자는 남기지 않는다', () => {
    expect(pairsOf('가', '가')).toEqual([])
  })

  test('오타를 지워도 오타 쌍은 남는다', () => {
    const state = play('는다', [confirm('은'), deleteChar, confirm('는')])

    expect(state.typoPairs).toEqual([{ expectedJamo: 'ㄴ', typedJamo: 'ㅇ' }])
  })
})

describe('조합 중 글자 판정', () => {
  /** 원문의 첫 글자를 치는 중에 조합 중 글자가 text일 때의 판 상태 */
  const composing = (source: string, text: string) => play(source, [compose(text)])

  test('목표 글자로 완성될 수 있으면 중립이다', () => {
    for (const text of ['ㅎ', '하', '한']) {
      const state = composing('한', text)

      expect(state.composingText).toBe(text)
      expect(state.composingStatus).toBe('neutral')
    }
  })

  test('목표 글자로 이어질 수 없으면 확정 전에 바로 틀림이다', () => {
    expect(composing('한', '고').composingStatus).toBe('incorrect')
  })

  test("다음 글자의 초성이 받침으로 붙은 도깨비불은 중립이다", () => {
    // '하나'를 치는 중에 ㄴ까지 치면 '한'이 보인다.
    expect(composing('하나', '한').composingStatus).toBe('neutral')
  })

  test('받침과 다음 글자의 초성이 겹받침으로 조합된 도깨비불도 중립이다', () => {
    // '갈비'를 치는 중에 ㅂ까지 치면 ㄹ과 ㅂ이 겹받침 ㄼ로 조합된다.
    expect(composing('갈비', '갋').composingStatus).toBe('neutral')
    expect(composing('갈비', '갉').composingStatus).toBe('incorrect')
  })

  test('다음 글자가 공백이면 받침이 붙은 글자는 도깨비불이 아니라 틀림이다', () => {
    expect(composing('하 ', '한').composingStatus).toBe('incorrect')
  })

  test('도깨비불이 풀리면 넘어간 초성을 다음 글자 자리에서 판정한다', () => {
    // Chrome은 도깨비불이 풀릴 때 확정 직전에 확정 글자를 조합 중 글자로 한 번 더 알린다.
    const state = play('하나', [compose('한'), compose('하'), confirm('하'), compose('나')])

    expect(statuses(state)).toEqual(['correct', 'pending'])
    expect(state.composingText).toBe('나')
    expect(state.composingStatus).toBe('neutral')
  })

  test('겹받침을 치는 중간 단계는 중립이다', () => {
    expect(composing('닭', '달').composingStatus).toBe('neutral')
  })

  test('커서 자리의 글자를 목표로 판정한다', () => {
    const neutral = play('가나', [confirm('가'), compose('나')])
    const incorrect = play('가나', [confirm('가'), compose('가')])

    expect(neutral.composingStatus).toBe('neutral')
    expect(incorrect.composingStatus).toBe('incorrect')
  })

  test('글자가 확정되면 조합 중 글자가 사라진다', () => {
    const state = play('한', [compose('고'), confirm('고')])

    expect(state.composingText).toBe('')
    expect(state.composingStatus).toBe('neutral')
  })
})

describe('판 끝내기', () => {
  test('마지막 글자가 확정된 시각에 판이 끝난다', () => {
    const halfway = play('가나', [confirm('가')])
    const done = play('가나', [confirm('가'), confirm('나')])

    expect(halfway.finishedAt).toBeNull()
    expect(done.finishedAt).toBe(1000)
  })

  test('원문을 넘치는 글자와 끝난 뒤의 입력은 무시한다', () => {
    const state = play('가', [confirm('가나다'), confirm('라')])

    expect(statuses(state)).toEqual(['correct'])
    expect(state.cursor).toBe(1)
    expect(state.finishedAt).toBe(0)
  })
})

describe('한/영 불일치', () => {
  test('판의 첫 입력이 불일치면 판 상태를 바꾸지 않고 안내 신호만 낸다', () => {
    const start = startAttempt('가나')
    const state = applyInput(start, confirm('r'), 0)

    expect(state).toEqual({ ...start, scriptMismatch: true })
  })

  test('무시된 첫 입력 뒤의 맞는 입력이 판을 시작하고 안내를 거둔다', () => {
    const state = play('가나', [confirm('r'), confirm('가')])

    expect(statuses(state)).toEqual(['correct', 'pending'])
    expect(state.startedAt).toBe(1000)
    expect(state.scriptMismatch).toBe(false)
  })

  test('글 중간 불일치는 오타로 기록되고 안내 신호를 낸다', () => {
    const state = play('가나다', [confirm('가'), confirm('s')])

    expect(statuses(state)).toEqual(['correct', 'incorrect', 'pending'])
    expect(state.cursor).toBe(2)
    expect(state.scriptMismatch).toBe(true)
  })

  test('라틴 문자 자리에 한글이 들어와도 불일치다', () => {
    expect(play('ab', [compose('ㅁ')]).scriptMismatch).toBe(true)
    expect(play('ab', [confirm('a'), confirm('ㅠ')]).scriptMismatch).toBe(true)
  })

  test('글 중간에 조합 중 글자가 불일치여도 안내 신호를 낸다', () => {
    const state = play('ab', [confirm('a'), compose('ㅠ')])

    expect(state.composingStatus).toBe('incorrect')
    expect(state.scriptMismatch).toBe(true)
  })

  test('공백, 숫자, 문장부호는 불일치로 보지 않는다', () => {
    for (const [source, typed] of [
      ['가', ' '],
      ['가', '1'],
      ['가', '.'],
      [' ', 'r'],
      ['1', 'r'],
      ['.', 'ㄱ'],
    ] as const) {
      const state = play(source, [confirm(typed)])

      expect(state.scriptMismatch).toBe(false)
      expect(state.cursor).toBe(1)
    }
  })
})

/** 실제로 친 시간만 정하고 나머지는 아무 값이나 둔 결과 문맥 */
const at = (typingMs: number): ResultContext => ({
  textId: 'seosi',
  language: 'ko',
  typingMs,
  endedAt: 10_000,
})

describe('결과', () => {
  test('타수는 맞게 친 글자의 두벌식 타수를 실제로 친 시간(분)으로 나눈 값이다', () => {
    const state = play('닭 가', [confirm('닭'), confirm(' '), confirm('거')]) // 오타는 타수에 넣지 않는다

    // 닭(4타) + 공백(1타) = 5타를 3초(0.05분) 동안 쳤다.
    expect(resultOf(state, at(3_000)).keystrokesPerMinute).toBeCloseTo(100)
  })

  test('판이 끝나기 전에도 지금까지의 누적 평균 타수를 낸다', () => {
    const state = play('닭 가', [confirm('닭')])

    expect(resultOf(state, at(6_000)).keystrokesPerMinute).toBeCloseTo(40)
  })

  test('실제로 친 시간이 없으면 타수는 0이다', () => {
    expect(resultOf(startAttempt('가'), at(0)).keystrokesPerMinute).toBe(0)
  })

  test('정확도는 맞은 글자 수를 친 글자 수로 나눈 값이다', () => {
    const state = play('가나다', [confirm('가'), confirm('너')])

    // 아직 치지 않은 '다'는 세지 않는다.
    expect(resultOf(state, at(1_000)).accuracy).toBe(0.5)
  })

  test('판을 끝까지 치면 결과 하나에 글, 시각, 측정값, 오타 쌍, 완주 여부가 모두 담긴다', () => {
    // 이벤트마다 1초씩 흐른다: 0초 '거'(오타), 1초 지우기, 2초 '가', 3초 '나'
    const state = play('가나', [confirm('거'), deleteChar, confirm('가'), confirm('나')])

    expect(resultOf(state, { textId: 'seosi', language: 'ko', typingMs: 3_000, endedAt: 3_000 })).toEqual({
      textId: 'seosi',
      language: 'ko',
      startedAt: 0,
      endedAt: 3_000,
      typingMs: 3_000,
      keystrokesPerMinute: 80, // 가(2타) + 나(2타) = 4타 ÷ 0.05분
      accuracy: 1,
      fixedTypoCount: 1,
      typoPairs: [{ expectedJamo: 'ㅏ', typedJamo: 'ㅓ' }],
      completed: true,
    })
  })

  test('중간에 그만둔 판은 부분 결과다', () => {
    const state = play('가나', [confirm('가')])

    const result = resultOf(state, { textId: null, language: 'ko', typingMs: 1_000, endedAt: 5_000 })

    expect(result.completed).toBe(false)
    expect(result.endedAt).toBe(5_000)
    expect(result.textId).toBeNull()
  })

  test('결과는 JSON으로 옮겨도 그대로다', () => {
    const state = play('가나', [confirm('거'), confirm('나')])
    const result = resultOf(state, at(2_000))

    expect(JSON.parse(JSON.stringify(result))).toEqual(result)
  })
})

describe('자주 틀린 자모', () => {
  test('오타 쌍을 목표 자모별로 세어 많이 틀린 순서로 돌려준다', () => {
    const pairs = [
      { expectedJamo: 'ㅏ', typedJamo: 'ㅓ' },
      { expectedJamo: 'ㄴ', typedJamo: 'ㅇ' },
      { expectedJamo: 'ㄴ', typedJamo: 'ㄹ' },
    ]

    expect(frequentJamo(pairs, 5)).toEqual([
      { jamo: 'ㄴ', count: 2 },
      { jamo: 'ㅏ', count: 1 },
    ])
  })

  test('많이 틀린 몇 개만 돌려주고, 같은 횟수면 먼저 틀린 자모가 앞선다', () => {
    const pairs = ['ㄷ', 'ㄱ', 'ㄴ', 'ㄱ'].map((expectedJamo) => ({ expectedJamo, typedJamo: 'ㅇ' }))

    expect(frequentJamo(pairs, 2)).toEqual([
      { jamo: 'ㄱ', count: 2 },
      { jamo: 'ㄷ', count: 1 },
    ])
  })

  test('목표 자모가 없는 자리(더 친 받침)는 세지 않는다', () => {
    const pairs = [{ expectedJamo: '', typedJamo: 'ㄴ' }]

    expect(frequentJamo(pairs, 5)).toEqual([])
  })
})
