import { describe, expect, test } from 'vitest'
import { applyInput, resultOf, startAttempt, type AttemptInput, type AttemptState } from './attempt'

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

describe('결과', () => {
  test('타수는 맞게 친 글자의 두벌식 타수를 첫 입력부터 끝까지 걸린 분으로 나눈 값이다', () => {
    let state = startAttempt('닭 가')
    state = applyInput(state, compose('ㄷ'), 5_000) // 첫 입력부터 잰다
    state = applyInput(state, confirm('닭'), 6_000)
    state = applyInput(state, confirm(' '), 7_000)
    state = applyInput(state, confirm('거'), 8_000) // 오타는 타수에 넣지 않는다

    // 닭(4타) + 공백(1타) = 5타를 3초(0.05분) 동안 쳤다.
    expect(resultOf(state).keystrokesPerMinute).toBeCloseTo(100)
  })

  test('정확도는 맞은 글자 수를 친 글자 수로 나눈 값이다', () => {
    const state = play('가나다', [confirm('가'), confirm('너')])

    // 아직 치지 않은 '다'는 세지 않는다.
    expect(resultOf(state).accuracy).toBe(0.5)
  })
})
