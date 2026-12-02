import type { BuiltinText } from './builtin-texts'
import type { Language } from './language'

const languageNames: Readonly<Record<Language, string>> = { ko: '한국어', en: '영어' }

/** 내장 글 목록. 제목, 작가, 글자 수, 언어를 보여주고 글을 고르게 한다. */
export function TextList({
  texts,
  onSelect,
  onRandom,
}: {
  texts: readonly BuiltinText[]
  onSelect: (text: BuiltinText) => void
  onRandom: () => void
}) {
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
            <th>글자 수</th>
            <th>언어</th>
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
              <td>{Array.from(text.source).length}</td>
              <td>{languageNames[text.language]}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}
