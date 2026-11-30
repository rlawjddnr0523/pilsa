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

  test('조합 갱신은 글자 상태와 커서를 바꾸지 않는다', () => {
    const state = play('한', [compose('ㅎ'), compose('하'), compose('한')])

    expect(statuses(state)).toEqual(['pending'])
    expect(state.cursor).toBe(0)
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
