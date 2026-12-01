// 원문 이어 붙이기: 줄바꿈과 문단 구분을 공백 한 칸으로 바꾼다. 판 엔진 밖의 순수 함수다(ADR-0003).
// 이후 코드 단계에서 줄 구조를 보존하려면 이 단계를 건너뛰면 된다.

/** 줄바꿈(문단 구분 포함)과 그 둘레의 공백을 공백 한 칸으로 이어 붙인다. 글 앞뒤의 줄바꿈은 없앤다. */
export function joinLines(text: string): string {
  return text.replace(/[ \t]*(?:\r\n|\r|\n)\s*/g, ' ').trim()
}
