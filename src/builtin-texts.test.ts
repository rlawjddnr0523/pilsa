import { expect, test } from 'vitest'
import { builtinTexts } from './builtin-texts'
import { normalize } from './normalize'

test('내장 글이 하나 이상 있다', () => {
  expect(builtinTexts.length).toBeGreaterThan(0)
})

test('내장 글의 id는 서로 다르다', () => {
  const ids = builtinTexts.map((text) => text.id)

  expect(new Set(ids).size).toBe(ids.length)
})

test.each(builtinTexts.map((text) => [text.title, text] as const))(
  '%s: 메타데이터가 모두 채워져 있다',
  (_title, text) => {
    for (const value of [text.id, text.title, text.author, text.edition, text.copyrightBasis]) {
      expect(value.trim()).not.toBe('')
    }
  },
)

test.each(builtinTexts.map((text) => [text.title, text] as const))(
  '%s: 원문은 줄바꿈 없이 공백 한 칸으로 이어 붙어 있다',
  (_title, text) => {
    expect(text.source).toBe(text.source.replace(/\s+/g, ' ').trim())
    expect(text.source).not.toBe('')
  },
)

test('내장 글은 11편이다', () => {
  expect(builtinTexts).toHaveLength(11)
})

/** 길이 규칙의 예외인 시연용 짧은 글 */
const SHORT_TEXT_ID = 'snack-time'

test('시연용 짧은 글 간식 시간은 300자 이하다', () => {
  const text = builtinTexts.find((each) => each.id === SHORT_TEXT_ID)

  expect(text).toBeDefined()
  expect(Array.from(text!.source).length).toBeLessThanOrEqual(300)
})

test.each(
  builtinTexts.filter((text) => text.id !== SHORT_TEXT_ID).map((text) => [text.title, text] as const),
)(
  '%s: 원문은 500~1500자다',
  (_title, text) => {
    const length = Array.from(text.source).length

    expect(length).toBeGreaterThanOrEqual(500)
    expect(length).toBeLessThanOrEqual(1500)
  },
)

test.each(builtinTexts.map((text) => [text.title, text] as const))(
  '%s: 원문은 붙여넣은 글 정규화를 거쳐도 바뀌지 않는다',
  (_title, text) => {
    expect(normalize(text.source)).toBe(text.source)
  },
)
