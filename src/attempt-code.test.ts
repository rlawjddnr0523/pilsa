import { describe, expect, test } from 'vitest'
import {
  applyInput,
  resultOf,
  startAttempt,
  type AttemptInput,
  type AttemptState,
  type ResultContext,
} from './attempt'
import { isCodeLanguage, languages, type CodeLanguage } from './language'

/** 코드 원문에서 판을 시작해 입력 이벤트를 차례로 넣는다. 이벤트마다 1초씩 흐른다. */
function play(source: string, events: AttemptInput[], language: CodeLanguage = 'c'): AttemptState {
  return events.reduce(
    (state, event, i) => applyInput(state, event, i * 1000),
    startAttempt(source, language),
  )
}

const confirm = (text: string): AttemptInput => ({ type: 'confirm', text })

const statuses = (state: AttemptState) => state.chars.map((char) => char.status)

describe('줄 끝 Enter', () => {
  test('줄바꿈은 원문의 글자 하나이고 Enter 입력과 맞으면 맞음이다', () => {
    const state = play('a;\nb;', [confirm('a;'), confirm('\n')])

    expect(statuses(state)).toEqual(['correct', 'correct', 'correct', 'pending', 'pending'])
    expect(state.cursor).toBe(3)
  })

  test('Java 글도 같다', () => {
    expect(statuses(play('a\nb', [confirm('a\n')], 'java'))).toEqual([
      'correct',
      'correct',
      'pending',
    ])
  })

  test('줄 끝에서 다른 글자를 치면 오타이고 다음 줄로 넘어간다', () => {
    const state = play('a\nb', [confirm('a;'), confirm('b')])

    expect(statuses(state)).toEqual(['correct', 'incorrect', 'correct'])
    expect(state.chars[1]!.typed).toBe(';')
  })

  test('줄 중간의 Enter는 그 한 글자만 오타이고 줄은 넘어가지 않는다', () => {
    const state = play('ab;\nc', [confirm('a'), confirm('\n')])

    expect(statuses(state)).toEqual(['correct', 'incorrect', 'pending', 'pending', 'pending'])
    expect(state.cursor).toBe(2)
  })
})

describe('자동 들여쓰기', () => {
  /** 원문에서 커서 자리부터 남은 부분 */
  const rest = (state: AttemptState) =>
    state.chars
      .slice(state.cursor)
      .map((char) => char.expected)
      .join('')

  test('Enter 자리를 확정하면 커서는 다음 줄의 줄 앞 공백을 건너 첫 글자로 간다', () => {
    const state = play('a {\n    b\n}', [confirm('a {\n')])

    expect(rest(state)).toBe('b\n}')
  })

  test('빈 줄과 공백만 있는 줄은 치지 않는다', () => {
    const state = play('a\n\n    \n\t\n  b', [confirm('a\n')])

    expect(rest(state)).toBe('b')
  })

  test('틀린 글자로 Enter 자리를 확정해도 넘어간다', () => {
    expect(rest(play('a\n\n  b', [confirm('a;')]))).toBe('b')
  })

  test('첫 줄의 줄 앞 공백과 빈 줄도 치지 않는다', () => {
    expect(rest(play('\n  a', []))).toBe('a')
  })

  test('여러 글자가 한 번에 확정돼도 자동 들여쓰기를 건넌다', () => {
    const state = play('a\n  b', [confirm('a\nb')])

    expect(statuses(state)).toEqual(['correct', 'correct', 'pending', 'pending', 'correct'])
    expect(state.finishedAt).toBe(0)
  })

  test('자동 들여쓰기 자리는 원문 글자에 표시돼 있다', () => {
    const state = play('a b\n\n  c', [])

    expect(state.chars.map((char) => char.autoIndent === true)).toEqual([
      false,
      false, // 줄 안의 공백은 친다
      false,
      false, // Enter 자리
      true, // 빈 줄
      true,
      true,
      false,
    ])
  })

  test('마지막 Enter 뒤에 칠 글자가 없으면 판이 끝난다', () => {
    expect(play('a\n  ', [confirm('a\n')]).finishedAt).toBe(0)
  })

  test('영어 글의 줄바꿈 뒤 공백은 친다', () => {
    const state = applyInput(startAttempt('a\n b', 'en'), confirm('a\n'), 0)

    expect(state.cursor).toBe(2)
  })
})

const deleteChar: AttemptInput = { type: 'delete' }

describe('지우기', () => {
  test('줄 첫 글자에서 지우면 자동 들여쓰기를 건너 윗줄 끝(Enter 자리)으로 돌아간다', () => {
    const state = play('a\n\n    b', [confirm('a\n'), deleteChar])

    expect(state.cursor).toBe(1)
    expect(statuses(state).slice(0, 2)).toEqual(['correct', 'pending'])
  })

  test('지운 뒤 Enter를 다시 치면 같은 자리로 간다', () => {
    const state = play('a\n  b', [confirm('a\n'), deleteChar, confirm('\n')])

    expect(state.cursor).toBe(4)
    expect(state.chars[2]!.autoIndent).toBe(true)
  })

  test('틀렸던 Enter 자리를 지우면 고친 오타로 센다', () => {
    expect(play('a\n  b', [confirm('a;'), deleteChar]).fixedTypoCount).toBe(1)
  })

  test('첫 칠 자리에서는 지울 것이 없다', () => {
    const state = play('  ab', [deleteChar])

    expect(state.cursor).toBe(2)
  })

  test('첫 줄의 글자를 지워도 커서는 첫 줄의 줄 앞 공백 뒤에 남는다', () => {
    expect(play('  ab', [confirm('a'), deleteChar]).cursor).toBe(2)
  })
})

const deleteWord: AttemptInput = { type: 'deleteWord' }

describe('단어 지우기', () => {
  /** source를 typed까지 맞게 친 뒤 단어 지우기를 times번 한 판의 커서 */
  const cursorAfter = (source: string, typed: string, times = 1) =>
    play(source, [confirm(typed), ...Array<AttemptInput>(times).fill(deleteWord)]).cursor

  test('arr[index]를 친 뒤에는 ]를, 다시 하면 index를 지운다', () => {
    expect(cursorAfter('arr[index];', 'arr[index]')).toBe('arr[index'.length)
    expect(cursorAfter('arr[index];', 'arr[index]', 2)).toBe('arr['.length)
  })

  test('이어진 기호 묶음은 한 번에 지운다', () => {
    expect(cursorAfter('i++);x', 'i++);')).toBe('i'.length)
  })

  test('영문, 숫자, _는 이름 하나다', () => {
    expect(cursorAfter('=max_len2;', '=max_len2')).toBe('='.length)
  })

  test('이름 가운데에서는 그 이름의 앞부분만 지운다', () => {
    expect(cursorAfter('a+total', 'a+tot')).toBe('a+'.length)
  })

  test('커서 바로 앞이 공백이면 그 공백과 앞의 이름이나 기호 묶음을 함께 지운다', () => {
    expect(cursorAfter('int x', 'int ')).toBe(0)
    expect(cursorAfter('x == y', 'x == ')).toBe('x '.length)
  })

  test('줄 첫 글자에서는 자동 들여쓰기와 Enter를 건너 윗줄의 마지막 묶음까지 지운다', () => {
    expect(cursorAfter('f();\n\n    g', 'f();\n')).toBe('f'.length)
  })

  test('경계는 친 글이 아니라 원문에서 찾고, 지운 범위의 오타를 모두 센다', () => {
    // '['를 빼먹고 'arrin'을 쳤다.
    const state = play('arr[index', [confirm('arrin'), deleteWord])

    expect(state.cursor).toBe('arr['.length)
    expect(state.fixedTypoCount).toBe(1) // 'i' 자리의 'n'
    const again = play('arr[index', [confirm('arrin'), deleteWord, deleteWord])
    expect(again.cursor).toBe('arr'.length)
    expect(again.fixedTypoCount).toBe(2) // '[' 자리의 'i'
  })

  test('첫 줄의 줄 앞 공백은 지워도 다시 건너뛴다', () => {
    expect(cursorAfter('  ab', 'a')).toBe(2)
  })
})

/** 실제로 친 시간만 정하고 나머지는 아무 값이나 둔 C 결과 문맥 */
const at = (typingMs: number): ResultContext => ({
  textId: 'c-sample',
  language: 'c',
  typingMs,
  endedAt: 10_000,
})

describe('타수와 정확도', () => {
  test('직접 친 글자 하나가 1타이고 Enter도 1타다. 자동 들여쓰기는 타수에 넣지 않는다', () => {
    const state = play('a {\n\n    B;', [confirm('a {\nB;')])

    // a, 공백, {, Enter, B, ;
    expect(resultOf(state, at(60_000)).keystrokesPerMinute).toBeCloseTo(6)
    expect(resultOf(state, at(60_000)).completed).toBe(true)
  })

  test('자동 들여쓰기는 정확도의 친 글자가 아니다', () => {
    // 친 글자 4개(a, Enter, x, 그리고 Enter 오타) 가운데 둘이 틀렸다.
    const state = play('a\n    b\n    c', [confirm('a\nx;')])

    expect(resultOf(state, at(1_000)).accuracy).toBe(0.5)
  })

  test('Enter는 친 글자다', () => {
    expect(resultOf(play('a\nb', [confirm('a;')]), at(1_000)).accuracy).toBe(0.5)
  })

  test('아무것도 치지 않으면 자동 들여쓰기만 지났어도 정확도는 0이다', () => {
    expect(resultOf(play('  a', []), at(0)).accuracy).toBe(0)
  })
})

describe('오타 쌍', () => {
  test('(목표 글자, 실제로 친 글자) 하나다. Enter 자리와 Enter 오타도 같다', () => {
    const state = play('ab\nc', [confirm('a\n;')])

    expect(state.typoPairs).toEqual([
      { expectedJamo: 'b', typedJamo: '\n' },
      { expectedJamo: '\n', typedJamo: ';' },
    ])
  })
})

describe('한/영 불일치와 Caps Lock 안내', () => {
  test.each(['c', 'java'] as const)('%s: 첫 입력이 한글이면 무시하고 안내만 띄운다', (language) => {
    const state = play('{\n}', [{ type: 'compose', text: 'ㅁ' }], language)

    expect(state.scriptMismatch).toBe(true)
    expect(state.startedAt).toBeNull()
    expect(state.cursor).toBe(0)
  })

  test('치는 중의 Enter 자리에 들어온 한글도 불일치다', () => {
    expect(play('a\nb', [confirm('a'), confirm('ㅁ')]).scriptMismatch).toBe(true)
  })

  test('조합 중 글자는 목표 글자로 이어진다고 보지 않는다', () => {
    expect(play('ab', [confirm('a'), { type: 'compose', text: 'b' }]).composingStatus).toBe(
      'incorrect',
    )
  })

  test.each(['c', 'java'] as const)('%s: Caps Lock이 켜진 입력은 안내 신호를 낸다', (language) => {
    const state = play('ab', [{ type: 'confirm', text: 'a', capsLock: true }], language)

    expect(state.capsLock).toBe(true)
    expect(statuses(state)).toEqual(['correct', 'pending'])
  })
})

describe('언어', () => {
  test('C와 Java만 코드 언어다', () => {
    expect(languages.filter(isCodeLanguage)).toEqual(['c', 'java'])
  })
})
