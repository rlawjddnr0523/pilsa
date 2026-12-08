// 줄 나눔: 원문을 화면에 보일 줄로 나누고, 보일 줄(한국어와 영어 3줄, 코드 글 15줄)을 고른다.
// 브라우저를 모르는 순수 함수다.
// 한국어와 영어는 화면 폭에 맞춰 단어 경계에서 나누고, 코드 글은 원문의 줄바꿈에서만 나눈다.

/** 줄 하나의 범위: 원문 글자 위치 [시작, 끝). */
export type LineRange = readonly [start: number, end: number]

/** 한국어와 영어 글에서 한 번에 보이는 줄 수 */
export const VISIBLE_LINE_COUNT = 3

/** 코드 글에서 한 번에 보이는 줄 수 */
export const CODE_VISIBLE_LINE_COUNT = 15

/**
 * 원문을 단어 경계에서 줄로 나눈다. 단어 뒤의 공백은 그 단어와 같은 줄에 남아, 폭을 넘어도 된다.
 * 한 단어가 한 줄보다 길면 글자 단위로 끊는다.
 * @param widthOf 글자 하나의 너비. maxWidth와 같은 단위다.
 */
export function breakLines(
  source: string,
  maxWidth: number,
  widthOf: (char: string) => number,
): LineRange[] {
  const chars = Array.from(source)
  const lines: LineRange[] = []
  let lineStart = 0
  let lineWidth = 0
  let i = 0
  while (i < chars.length) {
    // 단어(공백 아닌 글자들)와 뒤따르는 공백들을 한 덩어리로 본다.
    let wordEnd = i
    let wordWidth = 0
    while (wordEnd < chars.length && chars[wordEnd] !== ' ') wordWidth += widthOf(chars[wordEnd++]!)
    let chunkEnd = wordEnd
    while (chunkEnd < chars.length && chars[chunkEnd] === ' ') chunkEnd++

    if (lineWidth > 0 && lineWidth + wordWidth > maxWidth) {
      lines.push([lineStart, i])
      lineStart = i
      lineWidth = 0
    }
    if (wordWidth > maxWidth) {
      // 한 줄보다 긴 단어: 글자 단위로 끊는다.
      for (let j = i; j < wordEnd; j++) {
        const w = widthOf(chars[j]!)
        if (lineWidth > 0 && lineWidth + w > maxWidth) {
          lines.push([lineStart, j])
          lineStart = j
          lineWidth = 0
        }
        lineWidth += w
      }
    } else {
      lineWidth += wordWidth
    }
    for (let j = wordEnd; j < chunkEnd; j++) lineWidth += widthOf(chars[j]!)
    i = chunkEnd
  }
  if (chars.length > 0) lines.push([lineStart, chars.length])
  return lines
}

/** 원문의 줄바꿈에서만 줄을 나눈다. 줄바꿈은 그 줄의 마지막 글자다. */
export function sourceLines(source: string): LineRange[] {
  const chars = Array.from(source)
  const lines: LineRange[] = []
  let lineStart = 0
  chars.forEach((char, i) => {
    if (char === '\n' || i === chars.length - 1) {
      lines.push([lineStart, i + 1])
      lineStart = i + 1
    }
  })
  return lines
}

/**
 * 보일 줄의 번호들. 커서가 보이는 줄들의 가운데(3줄이면 둘째, 15줄이면 8번째)에 닿은 뒤로는
 * 커서 줄이 그 자리에 머물게 한 줄씩 올라간다.
 * 첫 줄 앞으로는 올라가지 않고, 글 끝에서는 더 올리지 않고 마지막 줄들을 보여 준다.
 * @param visibleCount 한 번에 보이는 줄 수. 글의 줄이 이보다 적으면 모두 보인다.
 */
export function visibleLines(
  cursorLine: number,
  lineCount: number,
  visibleCount: number = VISIBLE_LINE_COUNT,
): number[] {
  const lastTop = Math.max(0, lineCount - visibleCount)
  const top = Math.min(Math.max(0, cursorLine - Math.floor(visibleCount / 2)), lastTop)
  const bottom = Math.min(lineCount, top + visibleCount)
  return Array.from({ length: bottom - top }, (_, k) => top + k)
}
