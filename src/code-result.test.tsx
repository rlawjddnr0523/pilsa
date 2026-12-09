import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, expect, test } from 'vitest'
import { applyInput, resultOf, startAttempt, typoPairsIn, type TypoPair } from './attempt'
import type { Clock } from './clock'
import type { CodeLanguage } from './language'
import { Practice } from './Practice'

afterEach(cleanup)

/** 코드 원문으로 판을 시작한다. 시각은 advance로만 흐른다. */
function setup(source: string, sessionTypoPairs: readonly TypoPair[] = []) {
  let now = 0
  const clock: Clock = { now: () => now, every: () => () => {} }
  function advance(ms: number) {
    now += ms
  }
  render(
    <Practice source={source} language="c" clock={clock} sessionTypoPairs={sessionTypoPairs} />,
  )
  const input = screen.getByLabelText<HTMLInputElement>('연습 입력')
  function type(char: string) {
    fireEvent.input(input, { target: { value: char }, data: char, inputType: 'insertText' })
  }
  /** Esc 메뉴를 열어 그만둔다. */
  function quit() {
    fireEvent.keyDown(input, { key: 'Escape' })
    fireEvent.click(screen.getByRole('button', { name: '그만두기' }))
  }
  return { input, type, advance, quit }
}

const result = () => within(screen.getByRole('region', { name: '결과' }))

const terms = () => result().getAllByRole('term').map((term) => term.textContent)

const values = () => result().getAllByRole('definition').map((value) => value.textContent)

const frequentChars = () =>
  within(result().getByRole('region', { name: '자주 틀린 글자' }))
    .getAllByRole('listitem')
    .map((item) => item.textContent)

test('자주 틀린 글자는 목표 글자별 상위 5개이고, Enter와 공백은 이름으로 보인다', () => {
  const pairs = Array.from('\n\n\n\n\n\n    ;;;;(((AAa', (expectedJamo) => ({
    expectedJamo,
    typedJamo: 'x',
  }))
  const { type } = setup('a', pairs)

  type('a')

  expect(frequentChars()).toEqual(['Enter 6번', '공백 4번', '; 4번', '( 3번', 'A 2번'])
})

test('자주 틀린 글자 막대는 가장 많이 틀린 글자를 100%로 두고 횟수에 비례한다', () => {
  const pairs = Array.from('\n\n\n\n;;;;;;;;;;', (expectedJamo) => ({
    expectedJamo,
    typedJamo: 'x',
  }))
  const { type } = setup('a', pairs)

  type('a')

  const widths = within(result().getByRole('region', { name: '자주 틀린 글자' }))
    .getAllByRole('listitem')
    .map((item) => (item.querySelector('.frequent-bar') as HTMLElement).style.width)
  expect(widths).toEqual(['100%', '40%'])
})

test('끝까지 치면 분당 타수, 정확도, 고친 오타 수, 실제로 친 시간이 보이고 WPM은 없다', () => {
  const { input, type, advance } = setup('ab;')

  type('x')
  fireEvent.keyDown(input, { key: 'Backspace' })
  type('a')
  advance(3_000)
  type('b')
  type(';')

  expect(terms()).toEqual(['타수', '정확도', '고친 오타', '시간'])
  expect(values()).toEqual(['60', '100%', '1', '0:03']) // 3타 ÷ 3초(0.05분)
  expect(result().queryByText(/WPM/)).toBeNull()
  expect(result().queryByText('부분 결과')).toBeNull()
})

test('중간에 그만두면 부분 결과가 보인다', () => {
  const { type, advance, quit } = setup('ab;', [{ expectedJamo: '\n', typedJamo: 'x' }])

  type('a')
  advance(2_000)
  quit()

  expect(result().getByText('부분 결과')).toBeDefined()
  expect(terms()).toEqual(['타수', '정확도', '고친 오타', '시간'])
  expect(values()).toEqual(['30', '100%', '0', '0:02'])
  expect(frequentChars()).toEqual(['Enter 1번'])
})

test('입력 없이 그만두면 결과가 없다는 안내만 보인다', () => {
  const { quit } = setup('ab;', [{ expectedJamo: 'a', typedJamo: 'x' }])

  quit()

  expect(result().getByText('친 글자가 없어 결과가 없습니다')).toBeDefined()
  expect(result().queryAllByRole('term')).toEqual([])
  expect(result().queryByRole('region', { name: '자주 틀린 글자' })).toBeNull()
  expect(result().queryByText('부분 결과')).toBeNull()
})

/** 원문 source의 첫 자리에 typed를 친 판의 결과 */
function codeResult(language: CodeLanguage, source: string, typed: string) {
  const attempt = applyInput(startAttempt(source, language), { type: 'confirm', text: typed }, 0)
  return resultOf(attempt, { textId: null, language, typingMs: 1_000, endedAt: 1_000 })
}

test('자주 틀린 글자는 C와 Java를 섞지 않고 같은 언어의 결과만 센다', () => {
  const results = [codeResult('c', 'ab', 'x'), codeResult('java', 'cd', 'x')]

  expect(typoPairsIn(results, 'c').map((pair) => pair.expectedJamo)).toEqual(['a'])
  expect(typoPairsIn(results, 'java').map((pair) => pair.expectedJamo)).toEqual(['c'])
})
