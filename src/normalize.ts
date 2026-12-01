// 붙여넣은 글 정규화: 키보드로 치기 어려운 문자를 칠 수 있는 문자로 바꾸거나 없앤다.

const replacements: ReadonlyArray<readonly [RegExp, string]> = [
  [/[‘’]/g, "'"],
  [/[“”]/g, '"'],
  [/…/g, '...'],
  // 줄바꿈, 탭, 연속 공백은 모두 공백 한 칸이다. 원문은 줄 구조 없이 이어 붙인다(ADR-0003).
  [/\s+/g, ' '],
]

// 두벌식 키보드로 칠 수 있는 문자: 한글 음절, 한글 낱자모, 공백과 ASCII 문장부호.
const untypable = /[^ -~가-힣ㄱ-ㆎ]/g

/** 붙여넣은 글을 칠 수 있는 원문으로 바꾼다. 칠 수 있는 글자가 없으면 빈 문자열이다. */
export function normalize(text: string): string {
  const replaced = replacements.reduce((acc, [pattern, to]) => acc.replace(pattern, to), text)
  return replaced.replace(untypable, '').replace(/ {2,}/g, ' ').trim()
}
