import { DEFAULT_LANGUAGE, isLanguage, type Language } from './language'

/** 테스트 전용 시작 통로로 지정한 고정 원문과 언어 */
export interface TestEntry {
  readonly source: string
  readonly language: Language
}

/**
 * URL 쿼리(`?text=원문&lang=언어`)에서 시작 통로의 값을 읽는다. text가 없거나 비어 있으면 null이다.
 * lang을 생략하거나 모르는 값이면 한국어다.
 * 이 통로를 켤지는 부르는 쪽이 정한다. 운영 빌드에서는 부르지 않는다(main.tsx).
 */
export function readTestEntry(search: string): TestEntry | null {
  const params = new URLSearchParams(search)
  const source = params.get('text')
  if (source === null || source.trim() === '') return null
  const lang = params.get('lang')
  return { source, language: lang !== null && isLanguage(lang) ? lang : DEFAULT_LANGUAGE }
}
