// 자동 닫힘의 짝 찾기: 코드 원문에서 여는 기호마다 짝이 되는 닫는 기호의 자리를 찾는다.
// 주석과 문자열 안인지는 Lezer 문법 분석으로 안다(ADR-0004). 판 엔진이 판을 시작할 때 한 번 부른다.

import { codePointIndexes, codeSyntax } from './code-syntax'
import type { CodeLanguage } from './language'

/** 여는 괄호와 짝이 되는 닫는 괄호. `<`는 자동 닫힘 대상이 아니다. */
const CLOSING_BRACKET: Readonly<Record<string, string>> = { '(': ')', '[': ']', '{': '}' }

const QUOTES = new Set(['"', "'"])

/**
 * 코드 원문에서 자동 닫힘 대상인 여는 기호의 자리와 그 짝이 되는 닫는 기호의 자리.
 * 대상은 `(`, `[`, `{`, 그리고 문자열과 문자를 여는 `"`, `'`이다. 주석과 문자열 안의 기호는 대상이 아니다.
 * 짝이 없는 괄호도 대상이 아니다. 자리는 원문 글자(코드 포인트)의 위치다.
 */
export function autoClosePairs(source: string, language: CodeLanguage): Map<number, number> {
  const syntax = codeSyntax[language]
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
      // 따옴표로 열고 같은 따옴표로 끝나면 여는 따옴표가 닫는 따옴표와 짝이다.
      // 여는 따옴표 앞의 접두(Python의 f"..." 같은 것)는 건너뛴다.
      let open = from
      while (open < last && !QUOTES.has(chars[open]!)) open++
      if (quoted && last > open && chars[last] === chars[open]) {
        pairs.set(open, last)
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
