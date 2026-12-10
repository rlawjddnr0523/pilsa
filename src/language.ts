/** 코드 언어와 화면에 보이는 이름. 코드 언어를 더할 때는 여기에 항목을 더한다. */
const codeLanguageNames = { c: 'C', java: 'Java', python: 'Python' } as const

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

/** 코드 언어가 아닌 언어. 언어 선택에 이 순서로 나오고, 그 뒤에 '코드'가 온다. */
export const proseLanguages: readonly Exclude<Language, CodeLanguage>[] = ['ko', 'en']

/** 모든 코드 언어. 순서는 codeLanguageNames를 따르고, 코드 선택의 순서도 이 순서다. */
export const codeLanguages = Object.keys(codeLanguageNames) as readonly CodeLanguage[]

/** 이번 세션에 코드 언어를 고른 적이 없을 때 '코드'가 고르는 코드 언어 */
export const DEFAULT_CODE_LANGUAGE: CodeLanguage = 'c'

/** 모든 언어. 순서는 languageNames를 따른다. */
export const languages = Object.keys(languageNames) as readonly Language[]

export function isLanguage(value: string): value is Language {
  return (languages as readonly string[]).includes(value)
}

export function isCodeLanguage(language: Language): language is CodeLanguage {
  return Object.hasOwn(codeLanguageNames, language)
}
