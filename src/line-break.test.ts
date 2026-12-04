import { expect, test } from 'vitest'
import { breakLines, CODE_VISIBLE_LINE_COUNT, sourceLines, visibleLines } from './line-break'

const cell = (_char: string) => 1 // 모든 글자 너비 1

const texts = (source: string, width: number, widthOf: (char: string) => number = cell) =>
  breakLines(source, width, widthOf).map(([start, end]) => source.slice(start, end))

test('단어 경계에서 줄을 나눈다', () => {
  expect(texts('aaa bbb ccc', 7)).toEqual(['aaa bbb ', 'ccc'])
})

test('줄 끝 공백은 앞 줄에 남아 너비를 넘어도 된다', () => {
  expect(texts('aaaa bbbb', 4)).toEqual(['aaaa ', 'bbbb'])
})

test('한 단어가 한 줄보다 길면 글자 단위로 끊는다', () => {
  expect(texts('abcdefg', 3)).toEqual(['abc', 'def', 'g'])
})

test('영어 원문은 공백에서만 나누고 하이픈 뒤에서는 나누지 않는다', () => {
  // 'It is well-'(11자)은 폭 12 안에 들어가지만, 하이픈 뒤에서 끊지 않고 단어 전체를 다음 줄로 넘긴다.
  expect(texts('It is well-known.', 12)).toEqual(['It is ', 'well-known.'])
})

test('글자 너비가 다르면 너비 합으로 나눈다', () => {
  expect(texts('가가 가', 4, (ch) => (ch === '가' ? 2 : 1))).toEqual(['가가 ', '가'])
})

test('줄 범위가 원문 전체를 빈틈없이 덮는다', () => {
  const source = '죽는 날까지 하늘을 우러러 한 점 부끄럼이 없기를'
  const lines = breakLines(source, 8, cell)
  expect(lines[0]![0]).toBe(0)
  expect(lines.at(-1)![1]).toBe(source.length)
  lines.slice(1).forEach(([start], i) => expect(start).toBe(lines[i]![1]))
})

test('폭이 바뀌면 다른 줄 나눔이 나온다', () => {
  expect(texts('aaa bbb ccc', 11)).toEqual(['aaa bbb ccc'])
})

test('빈 원문은 줄이 없다', () => {
  expect(breakLines('', 5, cell)).toEqual([])
})

test('커서가 첫째·둘째 줄이면 처음부터, 셋째 줄부터는 커서 줄이 가운데에 오게 올라간다', () => {
  expect(visibleLines(0, 10)).toEqual([0, 1, 2])
  expect(visibleLines(1, 10)).toEqual([0, 1, 2])
  expect(visibleLines(2, 10)).toEqual([1, 2, 3])
  expect(visibleLines(5, 10)).toEqual([4, 5, 6])
})

test('줄이 3줄보다 적으면 있는 줄만 보인다', () => {
  expect(visibleLines(0, 2)).toEqual([0, 1])
})

test('글 끝에서는 더 올리지 않고 마지막 3줄을 보여 준다', () => {
  expect(visibleLines(9, 10)).toEqual([7, 8, 9])
  expect(visibleLines(2, 3)).toEqual([0, 1, 2])
})

const keptTexts = (source: string) =>
  sourceLines(source).map(([start, end]) => Array.from(source).slice(start, end).join(''))

test('원문의 줄바꿈에서만 줄을 나누고, 줄바꿈은 그 줄의 끝에 남는다', () => {
  expect(keptTexts('a b {\n\n    c;\n}')).toEqual(['a b {\n', '\n', '    c;\n', '}'])
})

test('줄바꿈이 없는 원문은 한 줄이다', () => {
  expect(keptTexts('int x;')).toEqual(['int x;'])
})

test('빈 원문에는 줄이 없다', () => {
  expect(sourceLines('')).toEqual([])
})

/** 코드 글에서 보이는 줄 번호들의 [처음, 끝] */
const codeWindow = (cursorLine: number, lineCount: number) => {
  const shown = visibleLines(cursorLine, lineCount, CODE_VISIBLE_LINE_COUNT)
  return [shown[0], shown.at(-1)]
}

test('코드 글은 15줄을 보이고, 커서가 8번째 줄까지는 처음부터 보여 준다', () => {
  expect(visibleLines(0, 40, CODE_VISIBLE_LINE_COUNT)).toHaveLength(15)
  expect(codeWindow(0, 40)).toEqual([0, 14])
  expect(codeWindow(7, 40)).toEqual([0, 14])
})

test('코드 글은 커서가 8번째 줄에 닿은 뒤로 한 줄씩 올라가, 커서 줄이 8번째에 머문다', () => {
  expect(codeWindow(8, 40)).toEqual([1, 15])
  expect(codeWindow(9, 40)).toEqual([2, 16])
  expect(codeWindow(20, 40)).toEqual([13, 27])
})

test('코드 글 끝에서는 더 올리지 않고 마지막 15줄을 보여 준다', () => {
  expect(codeWindow(32, 40)).toEqual([25, 39])
  expect(codeWindow(39, 40)).toEqual([25, 39])
})

test('15줄보다 짧은 코드 글은 커서가 어디 있어도 모든 줄이 보인다', () => {
  expect(visibleLines(0, 5, CODE_VISIBLE_LINE_COUNT)).toEqual([0, 1, 2, 3, 4])
  expect(codeWindow(13, 14)).toEqual([0, 13])
})
