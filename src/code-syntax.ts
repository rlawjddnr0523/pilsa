// 코드 언어의 문법 분석. 분석은 Lezer에 맡긴다(ADR-0004). 자동 닫힘과 문법 색이 함께 쓴다.

import { parser as cppParser } from '@lezer/cpp'
import { parser as javaParser } from '@lezer/java'
import { parser as pythonParser } from '@lezer/python'
import type { CodeLanguage } from './language'

/** 코드 언어 하나의 문법 분석기와, 자동 닫힘에 쓰는 분석 결과의 노드 이름 */
interface CodeSyntax {
  /** 문법 색에 쓰는 강조 표시(styleTags)가 들어 있는 분석기 */
  readonly parser: typeof cppParser
  /** 따옴표로 열고 닫는 문자열과 문자. 여는 따옴표가 자동 닫힘 대상이고, 안에서는 자동 닫힘이 없다. */
  readonly quoted: readonly string[]
  /** 안에서 자동 닫힘이 없는 그 밖의 노드(주석, 원시 문자열 등) */
  readonly opaque: readonly string[]
}

/** 코드 언어마다의 문법. 코드 언어를 더할 때는 여기에 항목을 더한다. C는 C++ 문법으로 분석한다. */
export const codeSyntax: Readonly<Record<CodeLanguage, CodeSyntax>> = {
  c: {
    parser: cppParser,
    quoted: ['String', 'CharLiteral'],
    opaque: ['LineComment', 'BlockComment', 'RawString', 'SystemLibString'],
  },
  java: {
    parser: javaParser,
    quoted: ['StringLiteral', 'CharacterLiteral'],
    opaque: ['LineComment', 'BlockComment', 'TextBlock'],
  },
  python: {
    parser: pythonParser,
    quoted: ['String', 'FormatString'],
    opaque: ['Comment'],
  },
}

/** UTF-16 위치(Lezer가 쓰는 위치)마다 그 자리의 원문 글자(코드 포인트) 위치. 끝 위치도 담는다. */
export function codePointIndexes(source: string): number[] {
  const indexes: number[] = []
  let index = 0
  for (const char of source) {
    for (let k = 0; k < char.length; k++) indexes.push(index)
    index++
  }
  indexes.push(index)
  return indexes
}
