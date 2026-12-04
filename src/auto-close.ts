// 자동 닫힘의 짝 찾기: 코드 원문에서 여는 기호마다 짝이 되는 닫는 기호의 자리를 찾는다.
// 주석과 문자열 안인지는 Lezer 문법 분석으로 안다(ADR-0004). 판 엔진이 판을 시작할 때 한 번 부른다.

import { parser as cppParser } from '@lezer/cpp'
import { parser as javaParser } from '@lezer/java'
import type { CodeLanguage } from './language'

/** 코드 언어 하나의 문법 분석기와, 자동 닫힘에 쓰는 분석 결과의 노드 이름 */
interface AutoCloseSyntax {
  readonly parser: typeof cppParser
  /** 따옴표로 열고 닫는 문자열과 문자. 여는 따옴표가 자동 닫힘 대상이고, 안에서는 자동 닫힘이 없다. */
  readonly quoted: readonly string[]
  /** 안에서 자동 닫힘이 없는 그 밖의 노드(주석, 원시 문자열 등) */
  readonly opaque: readonly string[]
}

/** 코드 언어마다의 문법. 코드 언어를 더할 때는 여기에 항목을 더한다. C는 C++ 문법으로 분석한다. */
const SYNTAX: Readonly<Record<CodeLanguage, AutoCloseSyntax>> = {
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
}

/** 여는 괄호와 짝이 되는 닫는 괄호. `<`는 자동 닫힘 대상이 아니다. */
const CLOSING_BRACKET: Readonly<Record<string, string>> = { '(': ')', '[': ']', '{': '}' }

const QUOTES = new Set(['"', "'"])

/**
 * 코드 원문에서 자동 닫힘 대상인 여는 기호의 자리와 그 짝이 되는 닫는 기호의 자리.
 * 대상은 `(`, `[`, `{`, 그리고 문자열과 문자를 여는 `"`, `'`이다. 주석과 문자열 안의 기호는 대상이 아니다.
 * 짝이 없는 괄호도 대상이 아니다. 자리는 원문 글자(코드 포인트)의 위치다.
 */
export function autoClosePairs(source: string, language: CodeLanguage): Map<number, number> {
  const syntax = SYNTAX[language]
  const chars = Array.from(source)
  const indexOf = codePointIndexes(source)
  // 원문 글자마다 자동 닫힘이 없는 곳(주석, 문자열 안)인지
  const inside = Array<boolean>(chars.length).fill(false)
  const pairs = new Map<number, number>()

  syntax.parser.parse(source).iterate({
    enter(node) {
      const quoted = syntax.quoted.includes(node.name)
      if (!quoted && !syntax.opaque.includes(node.name)) return
      const from = indexOf[node.from]!
      const last = indexOf[node.to]! - 1
      for (let i = from; i <= last; i++) inside[i] = true
      // 따옴표로 시작해 같은 따옴표로 끝나면 여는 따옴표가 닫는 따옴표와 짝이다(L"..." 같은 접두는 없다).
      if (quoted && last > from && QUOTES.has(chars[from]!) && chars[last] === chars[from]) {
        pairs.set(from, last)
      }
      return false
    },
  })

  const open: number[] = []
  chars.forEach((char, i) => {
    if (inside[i]) return
    if (char in CLOSING_BRACKET) open.push(i)
    else if (open.length > 0 && CLOSING_BRACKET[chars[open.at(-1)!]!] === char) {
      pairs.set(open.pop()!, i)
    }
  })
  return pairs
}

/** UTF-16 위치(Lezer가 쓰는 위치)마다 그 자리의 원문 글자(코드 포인트) 위치. 끝 위치도 담는다. */
function codePointIndexes(source: string): number[] {
  const indexes: number[] = []
  let index = 0
  for (const char of source) {
    for (let k = 0; k < char.length; k++) indexes.push(index)
    index++
  }
  indexes.push(index)
  return indexes
}
