// 한글 모듈: 음절과 자모를 오가고 두벌식 타수를 센다. 자모는 한글 호환 자모(ㄱ, ㅏ 등)로 다룬다.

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

// 두벌식에서 두 키로 치는 자모. 쌍자음과 ㅒ, ㅖ는 Shift와 함께 한 키라서 여기에 없다.
const TWO_KEY_JAMO = new Set([...'ㅘㅙㅚㅝㅞㅟㅢ', ...'ㄳㄵㄶㄺㄻㄼㄽㄾㄿㅀㅄ'])

/** 두벌식으로 글을 칠 때 누르는 키 수. Shift는 세지 않고, 한글이 아닌 글자는 1타다. */
export function countKeystrokes(text: string): number {
  let count = 0
  for (const char of text) {
    for (const jamo of toJamo(char)) count += TWO_KEY_JAMO.has(jamo) ? 2 : 1
  }
  return count
}
