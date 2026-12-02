import { expect, test } from 'vitest'
import { applyInput, resultOf, startAttempt } from './attempt'
import { builtinEnglishTexts } from './builtin-english-texts'
import { builtinTexts } from './builtin-texts'
import { normalize } from './normalize'

const each = builtinEnglishTexts.map((text) => [text.title, text] as const)
const joined = builtinEnglishTexts.map((text) => text.source).join(' ')

test('내장 영어 글은 10편이고 모두 언어가 영어다', () => {
  expect(builtinEnglishTexts).toHaveLength(10)
  expect(builtinEnglishTexts.every((text) => text.language === 'en')).toBe(true)
})

test('내장 영어 글의 id는 서로 다르고 한국어 내장 글과도 겹치지 않는다', () => {
  const ids = [...builtinEnglishTexts, ...builtinTexts].map((text) => text.id)

  expect(new Set(ids).size).toBe(ids.length)
})

test.each(each)('%s: 메타데이터가 모두 채워져 있고 작가는 pilsa다', (_title, text) => {
  for (const value of [text.id, text.title, text.author, text.edition, text.copyrightBasis]) {
    expect(value.trim()).not.toBe('')
  }
  expect(text.author).toBe('pilsa')
})

test.each(each)('%s: 원문은 650~770자 안팎이다', (_title, text) => {
  const length = Array.from(text.source).length

  expect(length).toBeGreaterThanOrEqual(650)
  expect(length).toBeLessThanOrEqual(770)
})

test.each(each)('%s: 키보드로 칠 수 있는 문자만 쓴다', (_title, text) => {
  expect(text.source).toMatch(/^[\x20-\x7e]+$/)
})

test.each(each)('%s: 줄바꿈 없이 공백 한 칸으로 이어 붙어 있다', (_title, text) => {
  expect(text.source).toBe(text.source.replace(/\s+/g, ' ').trim())
})

test.each(each)('%s: 정규화해도 바뀌지 않는다', (_title, text) => {
  expect(normalize(text.source)).toBe(text.source)
})

test.each(each)('%s: 대문자로 시작하는 문장, 쉼표, 마침표가 있다', (_title, text) => {
  expect(text.source).toMatch(/^[A-Z]/)
  expect(text.source).toMatch(/[a-z],/)
  expect(text.source).toMatch(/[a-z]\./)
})

test.each([
  ['큰따옴표', /"/],
  ['작은따옴표', /[a-z]'[a-z]/],
  ['하이픈', /[a-z]-[a-z]/],
  ['콜론', /:/],
  ['세미콜론', /;/],
  ['숫자', /[0-9]/],
])('10편 전체에 %s가 나온다', (_name, pattern) => {
  expect(joined).toMatch(pattern)
})

test.each(each)('%s: 끝까지 100%로 쳐진다', (_title, text) => {
  const state = Array.from(text.source).reduce(
    (current, char, i) => applyInput(current, { type: 'confirm', text: char }, i * 100),
    startAttempt(text.source, 'en'),
  )
  const result = resultOf(state, {
    textId: text.id,
    language: 'en',
    typingMs: text.source.length * 100,
    endedAt: 1_000_000,
  })

  expect(result.completed).toBe(true)
  expect(result.accuracy).toBe(1)
  expect(result.typoPairs).toEqual([])
})
