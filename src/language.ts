/** 코드 언어와 화면에 보이는 이름. 코드 언어를 더할 때는 여기에 항목을 더한다. */
const codeLanguageNames = { c: 'C', java: 'Java' } as const

/** 코드 글의 언어 */
export type CodeLanguage = keyof typeof codeLanguageNames

/** 원문의 언어 */
export type Language = 'ko' | 'en' | CodeLanguage

/** 언어를 따로 정하지 않은 원문(테스트 전용 시작 통로 등)의 언어 */
export const DEFAULT_LANGUAGE: Language = 'ko'

/** 화면에 보이는 언어 이름 */
export const languageNames: Readonly<Record<Language, string>> = {
  ko: '한국어',
  en: '영어',
  ...codeLanguageNames,
}

/** 언어 선택에 나오는 언어. 선택의 순서도 이 순서다. 코드 언어는 아직 열지 않았다. */
export const selectableLanguages: readonly Language[] = ['ko', 'en']

/** 모든 언어. 순서는 languageNames를 따른다. */
export const languages = Object.keys(languageNames) as readonly Language[]

export function isLanguage(value: string): value is Language {
  return (languages as readonly string[]).includes(value)
}

export function isCodeLanguage(language: Language): language is CodeLanguage {
  return Object.hasOwn(codeLanguageNames, language)
}
