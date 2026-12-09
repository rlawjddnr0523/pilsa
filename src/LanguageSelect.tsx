import {
  codeLanguages,
  isCodeLanguage,
  languageNames,
  proseLanguages,
  type CodeLanguage,
  type Language,
} from './language'
import './LanguageSelect.css'

/** 언어 선택에서 코드 언어를 묶은 항목의 값 */
const CODE = 'code'

/**
 * 글 목록 위의 언어 선택(한국어 / 영어 / 코드). 지금 치는 글의 언어가 골라져 있다.
 * 코드 글을 치고 있으면 그 아래에서 코드 언어를 고른다. '코드'를 고르면 lastCodeLanguage가 된다.
 */
export function LanguageSelect({
  value,
  lastCodeLanguage,
  onChange,
}: {
  value: Language
  lastCodeLanguage: CodeLanguage
  onChange: (language: Language) => void
}) {
  return (
    <>
      <Choices
        label="언어"
        name="language"
        options={[
          ...proseLanguages.map((language) => [language, languageNames[language]] as const),
          [CODE, '코드'] as const,
        ]}
        value={isCodeLanguage(value) ? CODE : value}
        onChange={(chosen) => onChange(chosen === CODE ? lastCodeLanguage : chosen)}
      />
      {isCodeLanguage(value) && (
        <Choices
          label="코드 언어"
          name="code-language"
          options={codeLanguages.map((language) => [language, languageNames[language]] as const)}
          value={value}
          onChange={onChange}
        />
      )}
    </>
  )
}

/** 하나를 고르는 라디오 묶음. options는 [값, 화면 이름]이다. */
function Choices<Value extends string>({
  label,
  name,
  options,
  value,
  onChange,
}: {
  label: string
  name: string
  options: readonly (readonly [Value, string])[]
  value: Value
  onChange: (value: Value) => void
}) {
  return (
    <fieldset className="language-select" role="radiogroup" aria-label={label}>
      {options.map(([option, text]) => (
        <label key={option}>
          <input
            type="radio"
            name={name}
            value={option}
            checked={option === value}
            onChange={() => onChange(option)}
          />
          {text}
        </label>
      ))}
    </fieldset>
  )
}
