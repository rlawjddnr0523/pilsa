// 문자 체계: 글자가 한글인지 라틴 문자인지 가른다. 한/영 불일치를 찾는 데 쓴다.
// 공백, 숫자, 문장부호는 어느 쪽도 아니라서 불일치로 보지 않는다.

type Script = 'hangul' | 'latin' | null

function scriptOf(char: string): Script {
  if (/\p{Script=Hangul}/u.test(char)) return 'hangul'
  if (/\p{Script=Latin}/u.test(char)) return 'latin'
  return null
}

/** 목표 글자와 입력된 글자의 문자 체계(한글/라틴)가 다르면 참이다. */
export function isScriptMismatch(expected: string, typed: string): boolean {
  const want = scriptOf(expected)
  const got = scriptOf(typed)
  return want !== null && got !== null && want !== got
}
