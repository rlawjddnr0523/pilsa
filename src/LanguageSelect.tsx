import { languageNames, type Language } from './language'

const languages = Object.keys(languageNames) as Language[]

/** 글 목록 위의 언어 선택(한국어 / 영어). 지금 치는 글의 언어가 골라져 있다. */
export function LanguageSelect({
  value,
  onChange,
}: {
  value: Language
  onChange: (language: Language) => void
}) {
  return (
    <fieldset className="language-select" role="radiogroup" aria-label="언어">
      {languages.map((language) => (
        <label key={language}>
          <input
            type="radio"
            name="language"
            value={language}
            checked={language === value}
            onChange={() => onChange(language)}
          />
          {languageNames[language]}
        </label>
      ))}
    </fieldset>
  )
}
