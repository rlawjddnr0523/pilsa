// 문법 색: 코드 원문의 글자마다 어떤 문법 요소인지 Lezer 분석 결과에서 구한다(ADR-0004).
// 색 자체는 화면(app.css, theme.css)이 정한다.

import { highlightTree, tagHighlighter, tags } from '@lezer/highlight'
import { codePointIndexes, codeSyntax } from './code-syntax'
import type { CodeLanguage } from './language'

/** 색을 나누는 문법 요소의 종류 */
export type SyntaxKind =
  | 'keyword'
  | 'type'
  | 'function'
  | 'number'
  | 'string'
  | 'comment'
  | 'preprocessor'

/** Lezer의 강조 표시를 색 종류로 모은다. 하위 표시(제어 키워드, 줄 주석 등)는 상위 표시를 따른다. */
const highlighter = tagHighlighter([
  { tag: [tags.keyword, tags.bool], class: 'keyword' },
  { tag: tags.typeName, class: 'type' },
  {
    tag: [tags.function(tags.variableName), tags.function(tags.propertyName)],
    class: 'function',
  },
  { tag: tags.number, class: 'number' },
  // 문자열 안의 이스케이프는 문자열의 하위 표시가 아니라서 따로 적는다.
  { tag: [tags.string, tags.escape], class: 'string' },
  { tag: tags.comment, class: 'comment' },
  { tag: tags.processingInstruction, class: 'preprocessor' },
])

/**
 * 코드 원문의 글자(코드 포인트) 위치마다의 문법 색 종류. 색이 없는 글자(이름, 기호 등)는 undefined다.
 */
export function syntaxColors(source: string, language: CodeLanguage): (SyntaxKind | undefined)[] {
  const indexOf = codePointIndexes(source)
  const kinds = Array<SyntaxKind | undefined>(indexOf.at(-1)!).fill(undefined)
  highlightTree(codeSyntax[language].parser.parse(source), highlighter, (from, to, kind) => {
    kinds.fill(kind as SyntaxKind, indexOf[from]!, indexOf[to]!)
  })
  return kinds
}
