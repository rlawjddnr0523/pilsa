import { expect, test } from 'vitest'
import { pickRandomText, pickRandomTextIn } from './pick-text'
import type { BuiltinText } from './builtin-texts'
import type { Language } from './language'

function text(id: string, language: Language = 'ko'): BuiltinText {
  return {
    id,
    title: id,
    author: '작가',
    edition: '판본',
    copyrightBasis: '근거',
    language,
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

const mixed = [text('a'), text('x', 'en'), text('b'), text('y', 'en')]

test('무작위 선택은 고른 언어의 글 안에서만 고른다', () => {
  expect(pickRandomTextIn(mixed, 'ko', new Set(), () => 0).id).toBe('a')
  expect(pickRandomTextIn(mixed, 'ko', new Set(), () => 0.999).id).toBe('b')
  expect(pickRandomTextIn(mixed, 'en', new Set(), () => 0).id).toBe('x')
  expect(pickRandomTextIn(mixed, 'en', new Set(), () => 0.999).id).toBe('y')
})

test('영어 글을 쳐도 한국어 무작위 선택은 달라지지 않는다', () => {
  const played = new Set(['x', 'y'])

  expect(pickRandomTextIn(mixed, 'ko', played, () => 0).id).toBe('a')
  expect(pickRandomTextIn(mixed, 'ko', played, () => 0.999).id).toBe('b')
})

test('한 언어의 글을 모두 쳤으면 다른 언어에 안 친 글이 있어도 그 언어 전체에서 다시 고른다', () => {
  const played = new Set(['x', 'y'])

  expect(pickRandomTextIn(mixed, 'en', played, () => 0).id).toBe('x')
  expect(pickRandomTextIn(mixed, 'en', played, () => 0.999).id).toBe('y')
})

const code = [text('c1', 'c'), text('j1', 'java'), text('c2', 'c'), text('j2', 'java')]

test('C와 Java는 친 글 제외도, 모두 쳤는지도 따로 본다', () => {
  expect(pickRandomTextIn(code, 'c', new Set(['c1']), () => 0).id).toBe('c2')
  expect(pickRandomTextIn(code, 'java', new Set(['c1']), () => 0).id).toBe('j1')
  // Java를 모두 쳤으면 C에 안 친 글이 있어도 Java 전체에서 다시 고른다.
  expect(pickRandomTextIn(code, 'java', new Set(['j1', 'j2']), () => 0).id).toBe('j1')
})
