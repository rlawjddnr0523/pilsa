import { expect, test } from 'vitest'
import { readTestEntry } from './test-entry'

test('text 파라미터가 있으면 그 글과 한국어로 시작한다', () => {
  expect(readTestEntry('?text=%EA%B0%80%EB%82%98%20%EB%8B%A4')).toEqual({
    source: '가나 다',
    language: 'ko',
  })
})

test('언어 파라미터에 알려진 언어를 주면 그 언어를 쓴다', () => {
  expect(readTestEntry('?text=abc&lang=ko')).toEqual({ source: 'abc', language: 'ko' })
})

test('모르는 언어 값은 한국어로 본다', () => {
  expect(readTestEntry('?text=abc&lang=xx')?.language).toBe('ko')
})

test('text 파라미터가 없거나 비어 있으면 시작 통로를 쓰지 않는다', () => {
  expect(readTestEntry('')).toBeNull()
  expect(readTestEntry('?lang=ko')).toBeNull()
  expect(readTestEntry('?text=')).toBeNull()
})
