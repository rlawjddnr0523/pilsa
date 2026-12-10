import type { CodeLanguage } from './language'

/** 내장 코드 글 한 편이 지켜야 하는 크기. 한도를 바꿀 때는 여기만 고친다. */
export const codeTextLimits = {
  /** 코드 언어마다 최소 줄 수. Python에는 처음 보는 사람도 칠 수 있는 아주 짧은 글이 있다. */
  minLines: { c: 25, java: 25, python: 5 } satisfies Record<CodeLanguage, number>,
  maxLines: 60,
  /** 들여쓰기를 포함한 한 줄의 글자 수 */
  maxLineLength: 60,
} as const
