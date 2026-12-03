/** 원문의 언어 */
export type Language = 'ko' | 'en'

/** 언어를 따로 정하지 않은 원문(테스트 전용 시작 통로 등)의 언어 */
export const DEFAULT_LANGUAGE: Language = 'ko'

/** 화면에 보이는 언어 이름. 언어 선택의 순서도 이 순서다. */
export const languageNames: Readonly<Record<Language, string>> = { ko: '한국어', en: '영어' }

/** 모든 언어. 순서는 languageNames를 따른다. */
export const languages = Object.keys(languageNames) as readonly Language[]

export function isLanguage(value: string): value is Language {
  return (languages as readonly string[]).includes(value)
}
