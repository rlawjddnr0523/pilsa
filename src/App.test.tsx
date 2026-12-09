import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, expect, test } from 'vitest'
import { App } from './App'
import { builtinCTexts } from './builtin-c-texts'
import { builtinEnglishTexts } from './builtin-english-texts'
import { builtinJavaTexts } from './builtin-java-texts'
import { builtinTexts, type BuiltinText } from './builtin-texts'
import { toJamo, toSyllable } from './hangul'

afterEach(cleanup)

/** 영어 글 한 편을 통째로 치는 테스트의 제한 시간(ms). 느린 CI에서는 기본값 5초를 넘긴다. */
const WHOLE_TEXT_TIMEOUT = 20_000

function currentSource(): string {
  return screen.getByRole('paragraph').textContent ?? ''
}

test('앱이 본문 영역을 그린다', () => {
  render(<App />)

  expect(screen.getByRole('main')).toBeDefined()
})

const topBar = () => within(screen.getByRole('banner'))

/** 위쪽 막대 가운데의 지금 글 제목과 언어 */
const currentTextLabel = () =>
  screen.getByRole('group', { name: '지금 글' }).textContent

test('위쪽 막대에 pilsa 이름, 글 목록 버튼, 지금 글의 제목과 언어가 보인다', () => {
  render(<App random={() => 0} />)

  expect(topBar().getByText('pilsa')).toBeDefined()
  expect(topBar().getByRole('button', { name: '글 목록' })).toBeDefined()
  expect(currentTextLabel()).toBe(`${builtinTexts[0]!.title}한국어`)
})

test('다른 글을 고르면 위쪽 막대의 제목과 언어가 그 글로 바뀐다', () => {
  const target = builtinEnglishTexts.at(-1)!
  render(<App random={() => 0} />)

  fireEvent.click(topBar().getByRole('button', { name: '글 목록' }))
  fireEvent.click(languageChoice('영어'))
  fireEvent.click(screen.getByRole('button', { name: target.title }))

  expect(currentTextLabel()).toBe(`${target.title}영어`)
})

test('시작 통로로 연 글은 제목 없이 언어만 보인다', () => {
  render(<App testEntry={{ source: 'x;', language: 'java' }} />)

  expect(currentTextLabel()).toBe('Java')
})

test('글 붙여넣기 버튼이 보이지 않는다', () => {
  render(<App random={() => 0} />)

  expect(screen.queryByRole('button', { name: '글 붙여넣기' })).toBeNull()
})

test('시작 통로로 고정 원문을 주면 그 글로 바로 판이 시작된다', () => {
  render(<App testEntry={{ source: '가나 다\n라', language: 'ko' }} />)

  expect(currentSource()).toBe('가나 다 라')
})

/** 화면에 보이는 원문 줄들. Enter 자리는 ↵로 보인다. */
const shownLines = () => screen.getAllByRole('paragraph').map((line) => line.textContent)

test.each(['c', 'java'] as const)(
  '시작 통로로 %s 원문을 주면 줄 모양 그대로 보이고, 파일 끝의 줄바꿈은 넣지 않는다',
  (language) => {
    render(<App testEntry={{ source: 'f() {\r\n    x;\r\n\r\n}\r\n\r\n', language }} />)

    // 빈 줄은 치지 않으므로 Enter 표시 없이 빈 줄로 남는다.
    expect(shownLines()).toEqual(['f() {↵', '    x;↵', '', '}'])
  },
)

test('열면 내장 글 하나가 무작위로 시작된다', () => {
  render(<App random={() => 0} />)
  expect(currentSource()).toBe(builtinTexts[0]!.source)
})

test('난수가 달라지면 다른 글로 시작된다', () => {
  render(<App random={() => 0.999} />)
  expect(currentSource()).toBe(builtinTexts.at(-1)!.source)
})

test('목록에 제목, 작가, 글자 수, 언어가 보인다', () => {
  render(<App random={() => 0} />)

  fireEvent.click(screen.getByRole('button', { name: '글 목록' }))

  const list = screen.getByRole('region', { name: '글 목록' })
  for (const text of builtinTexts) {
    const row = within(list).getByRole('row', { name: new RegExp(text.title) })
    const cells = within(row).getAllByRole('cell')
    expect(cells.map((cell) => cell.textContent)).toEqual([
      text.title,
      text.author,
      String(Array.from(text.source).length),
      '한국어',
    ])
  }
})

test('목록에서 글을 고르면 그 글로 바뀌고 목록이 닫힌다', () => {
  const target = builtinTexts.at(-1)!
  render(<App random={() => 0} />)

  fireEvent.click(screen.getByRole('button', { name: '글 목록' }))
  fireEvent.click(screen.getByRole('button', { name: target.title }))

  expect(currentSource()).toBe(target.source)
  expect(screen.queryByRole('region', { name: '글 목록' })).toBeNull()
})

const languageChoice = (name: string) =>
  within(screen.getByRole('radiogroup', { name: '언어' })).getByRole<HTMLInputElement>('radio', {
    name,
  })

test('글 목록 위에 언어 선택이 있고, 열었을 때는 한국어가 골라져 있다', () => {
  render(<App random={() => 0} />)

  fireEvent.click(screen.getByRole('button', { name: '글 목록' }))

  expect(languageChoice('한국어').checked).toBe(true)
  expect(languageChoice('영어').checked).toBe(false)
  // 언어 선택이 글 목록보다 앞에 있다.
  const list = screen.getByRole('region', { name: '글 목록' })
  const selector = screen.getByRole('radiogroup', { name: '언어' })
  expect(selector.compareDocumentPosition(list) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
})

const listedTitles = () =>
  within(screen.getByRole('region', { name: '글 목록' }))
    .getAllByRole('row')
    .slice(1) // 머리행
    .map((row) => within(row).getAllByRole('cell')[0]!.textContent)

test('글 목록에는 고른 언어의 내장 글만 나온다', () => {
  render(<App random={() => 0} />)
  fireEvent.click(screen.getByRole('button', { name: '글 목록' }))
  expect(listedTitles()).toEqual(builtinTexts.map((text) => text.title))

  fireEvent.click(languageChoice('영어'))

  expect(listedTitles()).toEqual(builtinEnglishTexts.map((text) => text.title))
})

test('영어를 고르면 영어 내장 글로 판이 시작되고 목록은 열린 채 남는다', () => {
  render(<App random={() => 0} />)

  fireEvent.click(screen.getByRole('button', { name: '글 목록' }))
  fireEvent.click(languageChoice('영어'))

  expect(currentSource()).toBe(builtinEnglishTexts[0]!.source)
  expect(screen.getByRole('region', { name: '글 목록' })).toBeDefined()
  expect(languageChoice('영어').checked).toBe(true)
})

test('영어를 고를 때 시작하는 글은 무작위로 고른다', () => {
  render(<App random={() => 0.999} />)

  fireEvent.click(screen.getByRole('button', { name: '글 목록' }))
  fireEvent.click(languageChoice('영어'))

  expect(currentSource()).toBe(builtinEnglishTexts.at(-1)!.source)
})

test('언어를 고른 뒤 열린 목록에서도 입력과 일시정지는 기존 글 목록과 같다', () => {
  render(<App random={() => 0} />)
  clickTopButton('글 목록')
  fireEvent.click(languageChoice('영어'))

  // 새 판은 바로 칠 수 있다.
  expect(document.activeElement).toBe(practiceInput())
  expect(pauseGuide()).toBeNull()
  type(builtinEnglishTexts[0]!.source[0]!)

  // 목록의 단추로 포커스가 옮겨 가면 일시정지하고, 아무 키나 누르면 이어 한다.
  const button = screen.getByRole('button', { name: '무작위로 시작' })
  act(() => button.focus())
  expect(pauseGuide()).not.toBeNull()
  fireEvent.keyDown(button, { key: 'a' })
  expect(document.activeElement).toBe(practiceInput())
  expect(pauseGuide()).toBeNull()
  expect(screen.getByRole('region', { name: '글 목록' })).toBeDefined()
})

/** 글 목록을 열고 언어를 고른 뒤 목록을 닫는다. */
function chooseLanguage(name: string) {
  fireEvent.click(screen.getByRole('button', { name: '글 목록' }))
  fireEvent.click(languageChoice(name))
  fireEvent.click(screen.getByRole('button', { name: '글 목록' }))
}

function startRandom() {
  fireEvent.click(screen.getByRole('button', { name: '글 목록' }))
  fireEvent.click(screen.getByRole('button', { name: '무작위로 시작' }))
}

test('영어의 무작위로 시작은 영어 글에서 고르고, 입력을 시작한 영어 글은 뺀다', () => {
  render(<App random={() => 0} />)
  chooseLanguage('영어')
  startRandom()
  expect(currentSource()).toBe(builtinEnglishTexts[0]!.source)

  type(builtinEnglishTexts[0]!.source[0]!)
  startRandom()

  expect(currentSource()).toBe(builtinEnglishTexts[1]!.source)
})

test('영어 글을 쳐도 한국어 무작위 선택은 달라지지 않는다', () => {
  render(<App random={() => 0} />)
  chooseLanguage('영어')
  type(builtinEnglishTexts[0]!.source[0]!)

  chooseLanguage('한국어')

  expect(currentSource()).toBe(builtinTexts[0]!.source)
})

test('영어 결과 화면의 Enter는 다음 영어 무작위 글을 시작한다', () => {
  render(<App random={() => 0} />)
  chooseLanguage('영어')
  for (const char of builtinEnglishTexts[0]!.source) type(char)

  fireEvent.keyDown(practiceInput(), { key: 'Enter' })

  expect(screen.queryByRole('region', { name: '결과' })).toBeNull()
  expect(currentSource()).toBe(builtinEnglishTexts[1]!.source)
}, WHOLE_TEXT_TIMEOUT)

test('영어에서 한국어를 다시 고르면 한국어 무작위 글로 돌아온다', () => {
  render(<App random={() => 0} />)
  fireEvent.click(screen.getByRole('button', { name: '글 목록' }))
  fireEvent.click(languageChoice('영어'))
  fireEvent.click(languageChoice('한국어'))

  expect(currentSource()).toBe(builtinTexts[0]!.source)
})

test('영어 글을 끝까지 치면 타수와 정확도가 결과로 보인다', () => {
  render(<App random={() => 0} />)
  chooseLanguage('영어')

  for (const char of builtinEnglishTexts[0]!.source) type(char)

  const result = within(screen.getByRole('region', { name: '결과' }))
  expect(result.getByText('타수')).toBeDefined()
  expect(result.getByText('정확도').nextElementSibling?.textContent).toBe('100%')
}, WHOLE_TEXT_TIMEOUT)

function typeFirstChar() {
  const first = Array.from(builtinTexts[0]!.source)[0]!
  const input = screen.getByLabelText<HTMLInputElement>('연습 입력')
  fireEvent.input(input, { target: { value: first }, data: first, inputType: 'insertText' })
}

test('화면에 나왔지만 치지 않은 글은 무작위로 다시 나올 수 있다', () => {
  render(<App random={() => 0} />)
  expect(currentSource()).toBe(builtinTexts[0]!.source)

  fireEvent.click(screen.getByRole('button', { name: '글 목록' }))
  fireEvent.click(screen.getByRole('button', { name: '무작위로 시작' }))

  expect(currentSource()).toBe(builtinTexts[0]!.source)
})

test('입력을 시작한 글은 무작위에서 빠진다', () => {
  render(<App random={() => 0} />)
  typeFirstChar()

  fireEvent.click(screen.getByRole('button', { name: '글 목록' }))
  fireEvent.click(screen.getByRole('button', { name: '무작위로 시작' }))

  expect(currentSource()).toBe(builtinTexts[1]!.source)
})

const practiceInput = () => screen.getByLabelText<HTMLInputElement>('연습 입력')

const pauseGuide = () => screen.queryByText('클릭하거나 아무 키나 눌러 계속')

/** 상단 단추를 눌러 포커스가 그 단추로 옮겨 간 상태를 만든다. */
function clickTopButton(name: string) {
  const button = screen.getByRole('button', { name })
  button.focus() // jsdom의 click은 포커스를 옮기지 않는다
  fireEvent.click(button)
  return button
}

test('글 목록 단추를 누른 뒤에도 Esc는 일시정지 메뉴를 연다', () => {
  render(<App random={() => 0} />)
  typeFirstChar()

  const button = clickTopButton('글 목록')
  fireEvent.keyDown(button, { key: 'Escape' })

  expect(screen.getByRole('group', { name: '일시정지 메뉴' })).toBeDefined()
})

test('글 목록 단추를 누른 뒤 Enter나 Space는 단추를 다시 누르지 않고 판으로 돌아와 이어 한다', () => {
  render(<App random={() => 0} />)
  typeFirstChar()
  const button = clickTopButton('글 목록')
  expect(pauseGuide()).not.toBeNull()

  const enterNotPrevented = fireEvent.keyDown(button, { key: 'Enter' })

  expect(enterNotPrevented).toBe(false)
  expect(document.activeElement).toBe(practiceInput())
  expect(pauseGuide()).toBeNull()

  button.focus()
  expect(fireEvent.keyDown(button, { key: ' ' })).toBe(false)
  expect(screen.getByRole('region', { name: '글 목록' })).toBeDefined()
})

/** 조합 없이 글자를 확정해 넣는다. */
function type(text: string) {
  fireEvent.input(practiceInput(), { target: { value: text }, data: text, inputType: 'insertText' })
}

const frequentJamo = () =>
  within(screen.getByRole('region', { name: '자주 틀린 자모' }))
    .getAllByRole('listitem')
    .map((item) => item.textContent)

test('결과 화면의 Enter는 다음 무작위 글을 시작한다', () => {
  render(<App random={() => 0} />)
  type(builtinTexts[0]!.source)
  expect(screen.getByRole('region', { name: '결과' })).toBeDefined()

  fireEvent.keyDown(practiceInput(), { key: 'Enter' })

  expect(screen.queryByRole('region', { name: '결과' })).toBeNull()
  expect(currentSource()).toBe(builtinTexts[1]!.source)
})

/** 지금 판을 그만둬 부분 결과를 본다. */
function quit() {
  fireEvent.keyDown(practiceInput(), { key: 'Escape' })
  fireEvent.click(screen.getByRole('button', { name: '그만두기' }))
}

const listItems = (name: string) =>
  within(screen.getByRole('region', { name }))
    .getAllByRole('listitem')
    .map((item) => item.textContent)

test('자주 틀린 글자와 자모는 지금 친 글과 같은 언어의 결과만 모아 센다', () => {
  render(<App random={() => 0} />)
  // 한국어 글의 첫 글자 자리에 다른 음절을 치고 그만둔다.
  const koreanFirst = Array.from(builtinTexts[0]!.source)[0]!
  const koreanTypo = koreanFirst === '뷁' ? '꿹' : '뷁'
  type(koreanTypo)
  quit()
  const koreanItems = listItems('자주 틀린 자모')

  chooseLanguage('영어')
  const first = builtinEnglishTexts[0]!.source[0]!
  type(first === 'z' ? 'q' : 'z')
  quit()

  expect(listItems('자주 틀린 글자')).toEqual([`${first} 1번`])

  // 한국어로 돌아와 같은 오타를 내면, 영어 오타는 섞이지 않고 한국어 결과끼리만 두 번이 된다.
  chooseLanguage('한국어')
  fireEvent.click(screen.getByRole('button', { name: '글 목록' }))
  fireEvent.click(screen.getByRole('button', { name: builtinTexts[0]!.title }))
  type(koreanTypo)
  quit()

  expect(listItems('자주 틀린 자모')).toEqual(koreanItems.map((item) => item!.replace('1번', '2번')))
})

test('자주 틀린 자모는 이번 세션에 친 판들의 오타 쌍 전체에서 센다', () => {
  render(<App random={() => 0} />)
  // 첫 글자의 중성만 바꿔 친다. 오타 쌍은 (원래 중성 → 바꾼 중성) 하나다.
  const [initial, medial, final] = toJamo(Array.from(builtinTexts[0]!.source)[0]!)
  expect(medial).toBeDefined() // 첫 글자가 한글 음절이어야 한다
  const typo = toSyllable([initial!, medial === 'ㅓ' ? 'ㅏ' : 'ㅓ', ...(final ? [final] : [])])
  const typoAndQuit = () => {
    type(typo)
    fireEvent.keyDown(practiceInput(), { key: 'Escape' })
    fireEvent.click(screen.getByRole('button', { name: '그만두기' }))
  }

  typoAndQuit()
  expect(frequentJamo()).toEqual([`${medial} 1번`])

  // Tab, Enter로 같은 글을 새 판으로 시작해 같은 오타를 내고 그만둔다.
  fireEvent.keyDown(practiceInput(), { key: 'Tab' })
  fireEvent.keyDown(practiceInput(), { key: 'Enter' })
  typoAndQuit()

  expect(frequentJamo()).toEqual([`${medial} 2번`])
})

const radiosIn = (group: string) =>
  within(screen.getByRole('radiogroup', { name: group }))
    .getAllByRole<HTMLInputElement>('radio')
    .map((radio) => radio.parentElement!.textContent)

const codeChoice = (name: string) =>
  within(screen.getByRole('radiogroup', { name: '코드 언어' })).getByRole<HTMLInputElement>('radio', {
    name,
  })

/** 화면의 코드가 이 글의 첫 부분인지 본다. 코드 화면은 앞의 15줄만 보여준다. */
function expectCodeText(text: BuiltinText) {
  const shown = shownLines().map((line) => line!.replace(/↵$/, ''))
  expect(shown).toEqual(text.source.split('\n').slice(0, 15))
}

test('언어 선택은 한국어, 영어, 코드이고, 코드를 골라야 C와 Java 선택이 나온다', () => {
  render(<App random={() => 0} />)
  fireEvent.click(screen.getByRole('button', { name: '글 목록' }))

  expect(radiosIn('언어')).toEqual(['한국어', '영어', '코드'])
  expect(screen.queryByRole('radiogroup', { name: '코드 언어' })).toBeNull()

  fireEvent.click(languageChoice('코드'))

  expect(languageChoice('코드').checked).toBe(true)
  expect(radiosIn('코드 언어')).toEqual(['C', 'Java'])
})

test('코드를 처음 고르면 C 무작위 글로 판이 시작되고 목록은 열린 채 남는다', () => {
  render(<App random={() => 0.999} />)
  fireEvent.click(screen.getByRole('button', { name: '글 목록' }))

  fireEvent.click(languageChoice('코드'))

  expect(codeChoice('C').checked).toBe(true)
  expectCodeText(builtinCTexts.at(-1)!)
  expect(screen.getByRole('region', { name: '글 목록' })).toBeDefined()
  expect(document.activeElement).toBe(practiceInput())
})

test('Java를 고르면 Java 무작위 글로 판이 시작되고 목록은 열린 채 남는다', () => {
  render(<App random={() => 0} />)
  fireEvent.click(screen.getByRole('button', { name: '글 목록' }))
  fireEvent.click(languageChoice('코드'))

  fireEvent.click(codeChoice('Java'))

  expect(languageChoice('코드').checked).toBe(true)
  expect(codeChoice('Java').checked).toBe(true)
  expectCodeText(builtinJavaTexts[0]!)
  expect(screen.getByRole('region', { name: '글 목록' })).toBeDefined()
})

test('같은 세션에서 코드를 다시 고르면 마지막에 고른 코드 언어가 나온다', () => {
  render(<App random={() => 0} />)
  fireEvent.click(screen.getByRole('button', { name: '글 목록' }))
  fireEvent.click(languageChoice('코드'))
  fireEvent.click(codeChoice('Java'))
  fireEvent.click(languageChoice('영어'))

  fireEvent.click(languageChoice('코드'))

  expect(codeChoice('Java').checked).toBe(true)
  expectCodeText(builtinJavaTexts[0]!)

  // C로 바꾼 뒤에는 C가 마지막에 고른 코드 언어다.
  fireEvent.click(codeChoice('C'))
  fireEvent.click(languageChoice('한국어'))
  fireEvent.click(languageChoice('코드'))

  expect(codeChoice('C').checked).toBe(true)
  expectCodeText(builtinCTexts[0]!)
})

const columnHeaders = () =>
  within(screen.getByRole('region', { name: '글 목록' }))
    .getAllByRole('columnheader')
    .map((header) => header.textContent)

const rowCells = (title: string) =>
  within(
    within(screen.getByRole('region', { name: '글 목록' })).getByRole('row', {
      name: new RegExp(title),
    }),
  )
    .getAllByRole('cell')
    .map((cell) => cell.textContent)

test.each([
  ['C', builtinCTexts],
  ['Java', builtinJavaTexts],
] as const)('%s 글 목록은 제목, 작가, 줄 수를 보여준다', (name, texts) => {
  render(<App random={() => 0} />)
  fireEvent.click(screen.getByRole('button', { name: '글 목록' }))
  fireEvent.click(languageChoice('코드'))
  fireEvent.click(codeChoice(name))

  expect(columnHeaders()).toEqual(['제목', '작가', '줄 수'])
  expect(listedTitles()).toEqual(texts.map((text) => text.title))
  for (const text of texts) {
    // 빈 줄도 센다. 편집기 화면의 마지막 줄 번호와 같다.
    const lineCount = text.source.match(/\n/g)!.length + 1
    expect(rowCells(text.title)).toEqual([text.title, 'pilsa', String(lineCount)])
  }
})

test('한국어와 영어 목록의 열은 제목, 작가, 글자 수, 언어 그대로다', () => {
  render(<App random={() => 0} />)
  fireEvent.click(screen.getByRole('button', { name: '글 목록' }))
  expect(columnHeaders()).toEqual(['제목', '작가', '글자 수', '언어'])

  fireEvent.click(languageChoice('영어'))

  expect(columnHeaders()).toEqual(['제목', '작가', '글자 수', '언어'])
})

test('코드 목록에서 글을 고르면 그 글로 바뀌고 목록이 닫힌다', () => {
  const target = builtinCTexts.at(-1)!
  render(<App random={() => 0} />)
  fireEvent.click(screen.getByRole('button', { name: '글 목록' }))
  fireEvent.click(languageChoice('코드'))

  fireEvent.click(screen.getByRole('button', { name: target.title }))

  expectCodeText(target)
  expect(screen.queryByRole('region', { name: '글 목록' })).toBeNull()
})

test('입력을 시작한 C 글은 C 무작위에서만 빠지고, Java는 따로 센다', () => {
  render(<App random={() => 0} />)
  chooseLanguage('코드')
  type(builtinCTexts[0]!.source[0]!)

  startRandom()
  expectCodeText(builtinCTexts[1]!)

  fireEvent.click(screen.getByRole('button', { name: '글 목록' }))
  fireEvent.click(codeChoice('Java'))
  expectCodeText(builtinJavaTexts[0]!)

  type(builtinJavaTexts[0]!.source[0]!)
  fireEvent.click(screen.getByRole('button', { name: '무작위로 시작' }))
  expectCodeText(builtinJavaTexts[1]!)

  // C로 돌아가면 C에서 친 첫 글만 빠져 있다.
  fireEvent.click(screen.getByRole('button', { name: '글 목록' }))
  fireEvent.click(codeChoice('C'))
  expectCodeText(builtinCTexts[1]!)
})

test('코드 결과 화면의 Enter를 누른 채 있어도, 다음 글에 반복 Enter가 들어가지 않는다', () => {
  render(<App random={() => 0} testEntry={{ source: 'ab', language: 'c' }} />)
  type('ab')

  fireEvent.keyDown(practiceInput(), { key: 'Enter' })
  fireEvent.keyDown(practiceInput(), { key: 'Enter', repeat: true })

  expectCodeText(builtinCTexts[0]!)
  expect(document.querySelectorAll('.char[data-state="incorrect"]')).toHaveLength(0)
})

test.each([
  ['C', builtinCTexts],
  ['Java', builtinJavaTexts],
] as const)('%s 결과 화면의 Enter는 같은 언어의 다음 무작위 글을 시작한다', (name, texts) => {
  render(<App random={() => 0} />)
  fireEvent.click(screen.getByRole('button', { name: '글 목록' }))
  fireEvent.click(languageChoice('코드'))
  fireEvent.click(codeChoice(name))
  fireEvent.click(screen.getByRole('button', { name: '글 목록' }))
  type(texts[0]!.source[0]!)
  quit()

  fireEvent.keyDown(practiceInput(), { key: 'Enter' })

  expect(screen.queryByRole('region', { name: '결과' })).toBeNull()
  expectCodeText(texts[1]!)
})
