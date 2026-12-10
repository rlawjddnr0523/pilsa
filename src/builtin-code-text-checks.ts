// 내장 코드 글이 함께 지켜야 하는 규칙의 검사. 테스트 파일에서만 부른다.
// 컴파일 검사는 언어마다 도구가 달라 <목록 이름>.compile.test.ts에 따로 둔다.
import { expect, test } from 'vitest'
import { applyInput, resultOf, startAttempt } from './attempt'
import { builtinEnglishTexts } from './builtin-english-texts'
import { builtinTexts, type BuiltinText } from './builtin-texts'
import { codeTextLimits } from './code-text-limits'
import { languageNames, type CodeLanguage } from './language'

/** 코드 언어마다 내장 글의 편수 */
const textCounts: Readonly<Record<CodeLanguage, number>> = { c: 10, java: 10, python: 3 }

/** 코드 언어마다 주석이 있는 줄을 찾는 패턴 */
const commentLine: Readonly<Record<CodeLanguage, RegExp>> = {
  c: /\/\/|\/\*/,
  java: /\/\/|\/\*/,
  python: /#/,
}

/** 코드 언어 하나의 내장 글 목록에 대한 테스트를 등록한다. */
export function testBuiltinCodeTexts(language: CodeLanguage, texts: readonly BuiltinText[]): void {
  const name = languageNames[language]
  const each = texts.map((text) => [text.title, text] as const)

  test(`내장 ${name} 글은 ${textCounts[language]}편이고 모두 언어가 ${name}다`, () => {
    expect(texts).toHaveLength(textCounts[language])
    expect(texts.every((text) => text.language === language)).toBe(true)
  })

  test(`내장 ${name} 글의 id와 제목은 서로 다르고 id는 다른 내장 글과도 겹치지 않는다`, () => {
    const ids = [...texts, ...builtinEnglishTexts, ...builtinTexts].map((text) => text.id)

    expect(new Set(ids).size).toBe(ids.length)
    expect(new Set(texts.map((text) => text.title)).size).toBe(texts.length)
    // 코드 언어끼리는 id 앞머리로 겹치지 않게 한다.
    expect(texts.filter((text) => !text.id.startsWith(`${language}-`))).toEqual([])
  })

  test.each(each)('%s: 메타데이터가 모두 채워져 있고 작가는 pilsa다', (_title, text) => {
    for (const value of [text.id, text.title, text.author, text.edition, text.copyrightBasis]) {
      expect(value.trim()).not.toBe('')
    }
    expect(text.author).toBe('pilsa')
  })

  test.each(each)('%s: 줄 수가 한도 안이다', (_title, text) => {
    const lines = text.source.split('\n').length

    expect(lines).toBeGreaterThanOrEqual(codeTextLimits.minLines[language])
    expect(lines).toBeLessThanOrEqual(codeTextLimits.maxLines)
  })

  test.each(each)('%s: 모든 줄이 들여쓰기를 포함해 길이 한도 안이다', (_title, text) => {
    const tooLong = text.source
      .split('\n')
      .filter((line) => line.length > codeTextLimits.maxLineLength)

    expect(tooLong).toEqual([])
  })

  test.each(each)('%s: 영문, 숫자, 기호, 공백, 줄바꿈만 쓴다(탭과 CR 없음)', (_title, text) => {
    expect(text.source).toMatch(/^[\x20-\x7e\n]+$/)
  })

  test.each(each)('%s: 파일 끝 줄바꿈, 첫 빈 줄, 줄 끝 공백이 없다', (_title, text) => {
    expect(text.source).not.toMatch(/^\n|\n$/)
    expect(text.source).not.toMatch(/ $/m)
  })

  test.each(each)('%s: 들여쓰기는 공백 4칸 단위다', (_title, text) => {
    const uneven = text.source.split('\n').filter((line) => line.search(/[^ ]/) % 4 > 0)

    expect(uneven).toEqual([])
  })

  test.each(each)('%s: 영어 주석이 몇 줄(1~5줄)만 있다', (_title, text) => {
    const commented = text.source.split('\n').filter((line) => commentLine[language].test(line))

    expect(commented.length).toBeGreaterThanOrEqual(1)
    expect(commented.length).toBeLessThanOrEqual(5)
  })

  test.each(each)('%s: 들여쓰기와 빈 줄을 빼고 치면 끝까지 100%로 쳐진다', (_title, text) => {
    const keys = Array.from(
      text.source
        .split('\n')
        .map((line) => line.trimStart())
        .filter((line) => line !== '')
        .join('\n'),
    )
    const state = keys.reduce(
      (current, char, i) => applyInput(current, { type: 'confirm', text: char }, i * 100),
      startAttempt(text.source, language),
    )
    const result = resultOf(state, {
      textId: text.id,
      language,
      typingMs: keys.length * 100,
      endedAt: 1_000_000,
    })

    expect(result.completed).toBe(true)
    expect(result.accuracy).toBe(1)
    expect(result.typoPairs).toEqual([])
  })
}
