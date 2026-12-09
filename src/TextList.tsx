import { useId } from 'react'
import type { BuiltinText } from './builtin-texts'
import { isCodeLanguage } from './language'
import './TextList.css'

/** 미리보기에 담는 원문 첫머리의 글자 수. 넘치는 부분은 화면에서 줄임표로 잘린다. */
const PREVIEW_LENGTH = 80

/** 글의 길이. 한국어와 영어는 글자 수, 코드 글은 줄 수(빈 줄 포함)다. */
function lengthOf(text: BuiltinText): string {
  return isCodeLanguage(text.language)
    ? `${text.source.split('\n').length}줄`
    : `${Array.from(text.source).length}자`
}

/** 글의 첫머리. 줄글은 줄바꿈을 공백 한 칸으로 잇고, 코드 글은 첫 줄을 보여준다. */
function previewOf(text: BuiltinText): string {
  const head = isCodeLanguage(text.language)
    ? text.source.split('\n')[0]!
    : text.source.replace(/\s+/g, ' ').trim()
  return Array.from(head).slice(0, PREVIEW_LENGTH).join('')
}

/**
 * 글 목록 서랍의 "아무 글이나 시작"과 한 언어의 내장 글 카드 목록.
 * 카드는 제목, 길이, 첫머리 미리보기를 보여주고 지금 치는 글을 표시한다.
 */
export function TextList({
  texts,
  currentTextId,
  onSelect,
  onRandom,
}: {
  texts: readonly BuiltinText[]
  /** 지금 치는 내장 글의 id. 내장 글이 아니면(테스트 전용 시작 통로) null이다. */
  currentTextId: string | null
  onSelect: (text: BuiltinText) => void
  onRandom: () => void
}) {
  return (
    <>
      <button type="button" className="text-random" data-drawer-row onClick={onRandom}>
        아무 글이나 시작
      </button>
      <ul className="text-cards">
        {texts.map((text) => (
          <li key={text.id}>
            <TextCard
              text={text}
              current={text.id === currentTextId}
              onSelect={() => onSelect(text)}
            />
          </li>
        ))}
      </ul>
    </>
  )
}

/** 글 카드 하나. 카드 전체가 버튼이고, 이름은 제목, 설명은 길이와 미리보기다. */
function TextCard({
  text,
  current,
  onSelect,
}: {
  text: BuiltinText
  current: boolean
  onSelect: () => void
}) {
  const id = useId()
  const code = isCodeLanguage(text.language)
  return (
    <button
      type="button"
      className="text-card"
      data-drawer-row
      aria-current={current ? 'true' : undefined}
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-meta ${id}-preview`}
      onClick={onSelect}
    >
      <span className="text-card-head">
        <span id={`${id}-title`} className="text-card-title">
          {text.title}
        </span>
        <span id={`${id}-meta`} className="text-card-meta">
          {current && <span className="text-card-current">지금 치는 글</span>}
          <span className="text-card-length">{lengthOf(text)}</span>
        </span>
      </span>
      <span
        id={`${id}-preview`}
        className="text-card-preview"
        data-code={code ? '' : undefined}
      >
        {previewOf(text)}
      </span>
    </button>
  )
}
