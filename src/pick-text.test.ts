import { expect, test } from 'vitest'
import { pickRandomText } from './pick-text'
import type { BuiltinText } from './builtin-texts'

function text(id: string): BuiltinText {
  return {
    id,
    title: id,
    author: '작가',
    edition: '판본',
    copyrightBasis: '근거',
    language: 'ko',
    source: '글',
  }
}

const texts = [text('a'), text('b'), text('c')]

test('난수에 따라 글을 고른다', () => {
  expect(pickRandomText(texts, new Set(), () => 0).id).toBe('a')
  expect(pickRandomText(texts, new Set(), () => 0.5).id).toBe('b')
  expect(pickRandomText(texts, new Set(), () => 0.999).id).toBe('c')
})

test('이번 세션에 이미 친 글은 빼고 고른다', () => {
  const played = new Set(['a', 'b'])

  expect(pickRandomText(texts, played, () => 0).id).toBe('c')
  expect(pickRandomText(texts, played, () => 0.999).id).toBe('c')
})

test('모두 쳤으면 다시 전체에서 고른다', () => {
  const played = new Set(['a', 'b', 'c'])

  expect(pickRandomText(texts, played, () => 0).id).toBe('a')
  expect(pickRandomText(texts, played, () => 0.999).id).toBe('c')
})

test('글이 하나도 없으면 오류다', () => {
  expect(() => pickRandomText([], new Set(), () => 0)).toThrow()
})
