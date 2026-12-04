// 글을 원문으로 만드는 순수 함수다. 판 엔진 밖에서 한다.
// 한국어와 영어는 줄바꿈과 문단 구분을 공백 한 칸으로 이어 붙이고(ADR-0003), 코드 글은 줄 구조를 유지한다(ADR-0004).

/** 줄바꿈(문단 구분 포함)과 그 둘레의 공백을 공백 한 칸으로 이어 붙인다. 글 앞뒤의 줄바꿈은 없앤다. */
export function joinLines(text: string): string {
  return text.replace(/[ \t]*(?:\r\n|\r|\n)\s*/g, ' ').trim()
}

/** 코드 글의 원문. 줄바꿈은 글자 하나(\n)로 맞추고, 파일 끝의 줄바꿈과 빈 줄은 넣지 않는다. */
export function codeSource(text: string): string {
  return text.replace(/\r\n?/g, '\n').replace(/(?:\n[ \t]*)+$/, '')
}
