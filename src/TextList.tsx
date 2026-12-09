import type { BuiltinText } from './builtin-texts'
import { isCodeLanguage, languageNames, type Language } from './language'
import './TextList.css'

/** 제목과 작가 뒤에 오는 열. [머리글, 글에서 얻는 값]이다. */
type Columns = readonly (readonly [string, (text: BuiltinText) => string | number])[]

const PROSE_COLUMNS: Columns = [
  ['글자 수', (text) => Array.from(text.source).length],
  ['언어', (text) => languageNames[text.language]],
]

/** 코드 글은 길이를 줄 수(빈 줄 포함)로 보여준다. */
const CODE_COLUMNS: Columns = [['줄 수', (text) => text.source.split('\n').length]]

/** 한 언어의 내장 글 목록. 제목, 작가와 언어에 따른 열을 보여주고 글을 고르게 한다. */
export function TextList({
  texts,
  language,
  onSelect,
  onRandom,
}: {
  texts: readonly BuiltinText[]
  language: Language
  onSelect: (text: BuiltinText) => void
  onRandom: () => void
}) {
  const columns = isCodeLanguage(language) ? CODE_COLUMNS : PROSE_COLUMNS
  return (
    <section className="text-list" aria-label="글 목록">
      <button type="button" onClick={onRandom}>
        무작위로 시작
      </button>
      <table>
        <thead>
          <tr>
            <th>제목</th>
            <th>작가</th>
            {columns.map(([heading]) => (
              <th key={heading}>{heading}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {texts.map((text) => (
            <tr key={text.id}>
              <td>
                <button type="button" onClick={() => onSelect(text)}>
                  {text.title}
                </button>
              </td>
              <td>{text.author}</td>
              {columns.map(([heading, valueOf]) => (
                <td key={heading}>{valueOf(text)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}
