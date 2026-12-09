// 한글 모듈: 음절과 자모를 오가고, 두벌식 타수를 세고, 조합 중 글자가 목표 글자로 이어질 수 있는지 판정한다.
// 자모는 한글 호환 자모(ㄱ, ㅏ 등)로 다룬다.

const INITIALS = [...'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ']
const MEDIALS = [...'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ']
// 종성 0번은 받침 없음이다.
const FINALS = ['', ...'ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ']

const FIRST_SYLLABLE = 0xac00 // '가'
const LAST_SYLLABLE = 0xd7a3 // '힣'
const MEDIAL_COUNT = 21
const FINAL_COUNT = 28

function isSyllable(char: string): boolean {
  const code = char.codePointAt(0)
  return code !== undefined && code >= FIRST_SYLLABLE && code <= LAST_SYLLABLE
}

/** 한글 호환 자모(ㄱ–ㅣ, 옛 자모 포함) 하나이면 참이다. */
export function isJamo(char: string): boolean {
  return /^[\u3131-\u318E]$/u.test(char)
}

/** 음절 하나를 [초성, 중성, 종성?]으로 나눈다. 음절이 아닌 글자는 [그 글자]다. */
export function toJamo(char: string): string[] {
  if (!isSyllable(char)) return [char]
  const offset = char.codePointAt(0)! - FIRST_SYLLABLE
  const initial = Math.floor(offset / (MEDIAL_COUNT * FINAL_COUNT))
  const medial = Math.floor(offset / FINAL_COUNT) % MEDIAL_COUNT
  const final = offset % FINAL_COUNT
  const jamo = [INITIALS[initial]!, MEDIALS[medial]!]
  if (final > 0) jamo.push(FINALS[final]!)
  return jamo
}

/** [초성, 중성?, 종성?]을 음절로 합친다. 초성만 있으면 그 자모를 돌려준다. */
export function toSyllable([initial, medial, final = '']: readonly string[]): string {
  if (medial === undefined) return initial ?? ''
  const i = INITIALS.indexOf(initial!)
  const m = MEDIALS.indexOf(medial)
  const f = FINALS.indexOf(final)
  if (i < 0 || m < 0 || f < 0) {
    throw new RangeError(`음절로 합칠 수 없는 자모: ${initial}${medial}${final}`)
  }
  return String.fromCodePoint(FIRST_SYLLABLE + (i * MEDIAL_COUNT + m) * FINAL_COUNT + f)
}

// 두벌식에서 두 키로 치는 자모와 그 키. 쌍자음과 ㅒ, ㅖ는 Shift와 함께 한 키라서 여기에 없다.
const TWO_KEY_JAMO: Readonly<Record<string, readonly [string, string]>> = {
  ㅘ: ['ㅗ', 'ㅏ'],
  ㅙ: ['ㅗ', 'ㅐ'],
  ㅚ: ['ㅗ', 'ㅣ'],
  ㅝ: ['ㅜ', 'ㅓ'],
  ㅞ: ['ㅜ', 'ㅔ'],
  ㅟ: ['ㅜ', 'ㅣ'],
  ㅢ: ['ㅡ', 'ㅣ'],
  ㄳ: ['ㄱ', 'ㅅ'],
  ㄵ: ['ㄴ', 'ㅈ'],
  ㄶ: ['ㄴ', 'ㅎ'],
  ㄺ: ['ㄹ', 'ㄱ'],
  ㄻ: ['ㄹ', 'ㅁ'],
  ㄼ: ['ㄹ', 'ㅂ'],
  ㄽ: ['ㄹ', 'ㅅ'],
  ㄾ: ['ㄹ', 'ㅌ'],
  ㄿ: ['ㄹ', 'ㅍ'],
  ㅀ: ['ㄹ', 'ㅎ'],
  ㅄ: ['ㅂ', 'ㅅ'],
}

/** 두벌식으로 글을 칠 때 누르는 키를 차례로 돌려준다. Shift는 키로 세지 않고, 한글이 아닌 글자는 그 글자 하나다. */
function toKeys(text: string): string[] {
  return Array.from(text)
    .flatMap(toJamo)
    .flatMap((jamo) => TWO_KEY_JAMO[jamo] ?? [jamo])
}

/** 두벌식으로 글을 칠 때 누르는 키 수. Shift는 세지 않고, 한글이 아닌 글자는 1타다. */
export function countKeystrokes(text: string): number {
  return toKeys(text).length
}

/**
 * 조합 중 글자가 목표 글자로 이어질 수 있는지. 조합 중 글자를 치려고 누른 키가 목표 글자를 치는 키의
 * 앞부분이면 이어진다('달'은 '닭'으로 이어진다). 다음 목표 글자의 초성까지 받침으로 붙은 도깨비불
 * ('하나'를 치는 중의 '한', '갈비'를 치는 중의 '갋')도 이어진다고 본다.
 */
export function canLeadTo(composing: string, target: string, next?: string): boolean {
  const typed = toKeys(composing)
  const reachable = toKeys(target)
  if (next !== undefined && isSyllable(next)) reachable.push(toKeys(next)[0]!)
  return typed.length <= reachable.length && typed.every((key, i) => key === reachable[i])
}
