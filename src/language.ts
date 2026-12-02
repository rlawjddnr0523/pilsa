/** 원문의 언어. MVP에서는 한국어뿐이다. */
export type Language = 'ko'

/** 언어를 따로 정하지 않은 원문(테스트 전용 시작 통로 등)의 언어 */
export const DEFAULT_LANGUAGE: Language = 'ko'

const LANGUAGES: readonly string[] = ['ko'] satisfies readonly Language[]

export function isLanguage(value: string): value is Language {
  return LANGUAGES.includes(value)
}
