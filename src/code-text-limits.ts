/** 내장 코드 글(C, Java) 한 편이 지켜야 하는 크기. 한도를 바꿀 때는 여기만 고친다. */
export const codeTextLimits = {
  minLines: 25,
  maxLines: 60,
  /** 들여쓰기를 포함한 한 줄의 글자 수 */
  maxLineLength: 60,} as const
