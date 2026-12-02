// 언어별 글자 규칙: 판 엔진이 판의 언어를 보고 고르는, 언어마다 다른 판정과 측정 방법을 한곳에 모은다.
// 판정 자체(확정된 글자를 원문 글자와 견주기), 지우기, 단어 지우기, 정확도는 언어와 상관없이 판 엔진이 한다.

import type { ComposingStatus, TypoPair } from './attempt'
import { canLeadTo, countKeystrokes, toJamo } from './hangul'
import type { Language } from './language'

export interface CharRules {
  /** 커서 자리의 목표 글자(target)와 그다음 글자(next)에 견준 조합 중 글자의 판정 */
  composingStatus(composing: string, target: string, next: string | undefined): ComposingStatus
  /** 오타 하나(원문 글자 expected 자리에 typed를 확정)에서 나온 오타 쌍 */
  typoPairsOf(expected: string, typed: string): TypoPair[]
  /** 맞게 친 글자들의 타수(키 입력 수). Shift는 세지 않는다. */
  countKeystrokes(text: string): number
}

/** 한국어: 자모 분해, 조합 중 글자 판정(도깨비불 포함), 두벌식 타수 */
const korean: CharRules = {
  composingStatus: (composing, target, next) =>
    canLeadTo(composing, target, next) ? 'neutral' : 'incorrect',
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

/** 영어: 글자는 확정되는 즉시 판정한다. 조합 중 글자와 도깨비불이 없고, 글자 하나가 1타다. */
const english: CharRules = {
  // 영어 글에는 조합할 글자가 없다. 조합 중 글자가 생겼다면 목표 글자로 이어질 수 없다.
  composingStatus: (composing) => (composing === '' ? 'neutral' : 'incorrect'),
  typoPairsOf: (expected, typed) => [{ expectedJamo: expected, typedJamo: typed }],
  countKeystrokes: (text) => Array.from(text).length,
}

const RULES: Readonly<Record<Language, CharRules>> = { ko: korean, en: english }

export function charRulesOf(language: Language): CharRules {
  return RULES[language]
}
