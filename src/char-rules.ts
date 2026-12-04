// 언어별 글자 규칙: 판 엔진이 판의 언어를 보고 고르는, 언어마다 다른 판정, 안내, 측정 방법을 한곳에 모은다.
// 판정 자체(확정된 글자를 원문 글자와 견주기), 지우기, 단어 지우기, 정확도는 판 엔진이 한다.
// 이 가운데 코드 글에서만 다른 것(단어 지우기의 경계, 자동 들여쓰기, 자동 닫힘)도 판 엔진에 있다.

import type { ComposingStatus, TypoPair } from './attempt'
import { canLeadTo, countKeystrokes, toJamo } from './hangul'
import { isCodeLanguage, type CodeLanguage, type Language } from './language'
import { isHangul, isScriptMismatch } from './script'

export interface CharRules {
  /** 커서 자리의 목표 글자(target)와 그다음 글자(next)에 견준 조합 중 글자의 판정 */
  composingStatus(composing: string, target: string, next: string | undefined): ComposingStatus
  /** 원문 글자 expected 자리에 들어온 typed가 한/영 불일치인지 */
  isScriptMismatch(expected: string, typed: string): boolean
  /** 오타 하나(원문 글자 expected 자리에 typed를 확정)에서 나온 오타 쌍 */
  typoPairsOf(expected: string, typed: string): TypoPair[]
  /** Caps Lock이 켜진 채 입력하면 Caps Lock 안내를 띄우는지 */
  readonly warnsCapsLock: boolean
  /** 맞게 친 글자들의 타수(키 입력 수). Shift는 세지 않는다. */
  countKeystrokes(text: string): number
}

/** 한국어: 자모 분해, 조합 중 글자 판정(도깨비불 포함), 두벌식 타수 */
const korean: CharRules = {
  composingStatus: (composing, target, next) =>
    canLeadTo(composing, target, next) ? 'neutral' : 'incorrect',
  // 목표 글자와 입력이 한글/라틴으로 갈릴 때만이다. 공백, 숫자, 문장부호 자리는 보지 않는다.
  isScriptMismatch,
  // 한글은 Caps Lock에 따라 달라지지 않는다.
  warnsCapsLock: false,
  /**
   * 원문 글자와 실제로 친 글자를 초성, 중성, 종성 자리별로 견주어 틀린 자리마다 오타 쌍을 만든다.
   * 한글 음절이 아닌 글자는 글자 전체를 한 자리로 본다. 한쪽에만 있는 자리는 빈 문자열과 짝짓는다.
   */
  typoPairsOf(expected, typed) {
    const expectedJamo = toJamo(expected)
    const typedJamo = toJamo(typed)
    const pairs: TypoPair[] = []
    for (let i = 0; i < Math.max(expectedJamo.length, typedJamo.length); i++) {
      const pair = { expectedJamo: expectedJamo[i] ?? '', typedJamo: typedJamo[i] ?? '' }
      if (pair.expectedJamo !== pair.typedJamo) pairs.push(pair)
    }
    return pairs
  },
  countKeystrokes,
}

/** 영어와 코드 글: 글자는 확정되는 즉시 판정한다. 조합 중 글자와 도깨비불이 없고, 글자 하나가 1타다. */
const english: CharRules = {
  // 영어 글과 코드 글에는 조합할 글자가 없다. 조합 중 글자가 생겼다면 목표 글자로 이어질 수 없다.
  composingStatus: (composing) => (composing === '' ? 'neutral' : 'incorrect'),
  // 영어 글과 코드 글에서는 목표 글자가 숫자, 공백, 문장부호여도 한글이 들어오면 입력기가 한글 상태다.
  isScriptMismatch: (_, typed) => isHangul(typed),
  warnsCapsLock: true,
  typoPairsOf: (expected, typed) => [{ expectedJamo: expected, typedJamo: typed }],
  countKeystrokes: (text) => Array.from(text).length,
}

const RULES: Readonly<Record<Exclude<Language, CodeLanguage>, CharRules>> = {
  ko: korean,
  en: english,
}

export function charRulesOf(language: Language): CharRules {
  // 코드 글의 글자 판정과 측정은 영어와 같다. Enter 자리의 줄바꿈도 글자 하나다.
  return isCodeLanguage(language) ? english : RULES[language]
}
