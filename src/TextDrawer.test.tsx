import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, expect, test } from 'vitest'
import { App } from './App'
import { builtinCTexts } from './builtin-c-texts'
import { builtinEnglishTexts } from './builtin-english-texts'
import { builtinJavaTexts } from './builtin-java-texts'
import { builtinTexts } from './builtin-texts'

afterEach(cleanup)

const listButton = () => within(screen.getByRole('banner')).getByRole('button', { name: '글 목록' })
const drawer = () => screen.getByRole('dialog', { name: '글 목록' })
const queryDrawer = () => screen.queryByRole('dialog', { name: '글 목록' })
/** 연습 화면에 보이는 원문 줄들. 코드 글은 줄마다 문단이므로 줄바꿈으로 잇는다. */
const currentSource = () =>
  within(screen.getByRole('main'))
    .getAllByRole('paragraph')
    .map((line) => line.textContent)
    .join('\n')

/** 위쪽 막대의 글 목록 버튼을 눌러 서랍을 연다. 실제 브라우저처럼 버튼에 초점을 둔 뒤 누른다. */
function openDrawer() {
  listButton().focus()
  fireEvent.click(listButton())
}

test('글 목록 버튼을 누르면 글 목록 서랍이 열리고, 연습 글은 그대로다', () => {
  render(<App random={() => 0} />)
  expect(queryDrawer()).toBeNull()

  openDrawer()

  expect(drawer()).toBeDefined()
  expect(listButton().getAttribute('aria-expanded')).toBe('true')
  expect(currentSource()).toBe(builtinTexts[0]!.source)
})

const practiceInput = () => screen.getByLabelText<HTMLInputElement>('연습 입력')
const pauseMenu = () => screen.queryByRole('group', { name: '일시정지 메뉴' })

/** 조합 없이 글자를 확정해 넣는다. */
function type(text: string) {
  fireEvent.input(practiceInput(), { target: { value: text }, data: text, inputType: 'insertText' })
}

test('열리면 키보드 초점이 서랍 안으로 들어간다', () => {
  render(<App random={() => 0} />)

  openDrawer()

  expect(drawer().contains(document.activeElement)).toBe(true)
})

test('Esc로 닫히고, 이 Esc는 일시정지 메뉴를 열지 않으며, 초점은 글 목록 버튼으로 돌아온다', () => {
  render(<App random={() => 0} />)
  type(Array.from(builtinTexts[0]!.source)[0]!)
  openDrawer()

  fireEvent.keyDown(document.activeElement!, { key: 'Escape' })

  expect(queryDrawer()).toBeNull()
  expect(pauseMenu()).toBeNull()
  expect(document.activeElement).toBe(listButton())
})

test('닫기 버튼으로 닫히고, 초점은 글 목록 버튼으로 돌아온다', () => {
  render(<App random={() => 0} />)
  openDrawer()

  fireEvent.click(within(drawer()).getByRole('button', { name: '닫기' }))

  expect(queryDrawer()).toBeNull()
  expect(document.activeElement).toBe(listButton())
})

test('서랍 바깥을 누르면 닫히고, 초점은 글 목록 버튼으로 돌아온다', () => {
  render(<App random={() => 0} />)
  openDrawer()

  fireEvent.click(screen.getByTestId('text-drawer-backdrop'))

  expect(queryDrawer()).toBeNull()
  expect(document.activeElement).toBe(listButton())
})

test('서랍 안을 누르면 닫히지 않는다', () => {
  render(<App random={() => 0} />)
  openDrawer()

  fireEvent.click(within(drawer()).getByRole('heading', { name: '글 목록' }))

  expect(queryDrawer()).not.toBeNull()
})

/** 서랍 안에서 Tab으로 갈 수 있는 곳들. 지금 초점부터 한 바퀴 돌며 모은다. */
function tabCycle(shiftKey = false): Element[] {
  const visited: Element[] = []
  for (let i = 0; i < 200; i++) {
    const before = document.activeElement!
    if (visited.includes(before)) break
    visited.push(before)
    const notPrevented = fireEvent.keyDown(before, { key: 'Tab', shiftKey })
    // jsdom은 Tab으로 초점을 옮기지 않는다. 막지 않은 Tab은 브라우저가 다음 곳으로 옮긴다고 보고 그 자리를 흉내 낸다.
    if (notPrevented) {
      const all = Array.from(
        document.querySelectorAll<HTMLElement>('button, input, [tabindex]'),
      ).filter((element) => element.tabIndex >= 0 && !(element instanceof HTMLInputElement && element.type === 'radio' && !element.checked))
      const index = all.indexOf(before as HTMLElement)
      all[shiftKey ? index - 1 : index + 1]?.focus()
    }
  }
  return visited
}

test('서랍이 열려 있는 동안 Tab과 Shift+Tab은 서랍 밖으로 나가지 않는다', () => {
  render(<App random={() => 0} />)
  openDrawer()

  for (const shiftKey of [false, true]) {
    const visited = tabCycle(shiftKey)
    expect(visited.length).toBeGreaterThan(2)
    for (const element of visited) expect(drawer().contains(element)).toBe(true)
    expect(document.activeElement).toBe(visited[0])
  }
})

test('서랍이 열려 있는 동안 판 입력을 받지 않는다', () => {
  render(<App random={() => 0} />)
  openDrawer()
  const inside = document.activeElement!

  // 서랍 안에서 누른 키는 판으로 가지 않는다.
  fireEvent.keyDown(inside, { key: 'a' })
  expect(document.activeElement).toBe(inside)
  // 숨긴 입력란에 글자가 들어와도 판은 그대로다.
  type(Array.from(builtinTexts[0]!.source)[0]!)
  expect(document.querySelectorAll('.char[data-state="correct"]')).toHaveLength(0)
  expect(queryDrawer()).not.toBeNull()
})

test('서랍에서 언어를 바꿔 새 판이 시작되어도 초점은 서랍 안에 남는다', () => {
  render(<App random={() => 0} />)
  openDrawer()

  fireEvent.click(within(drawer()).getByRole('tab', { name: '영어' }))

  expect(drawer().contains(document.activeElement)).toBe(true)
})

test('서랍을 닫으면 다시 판 입력을 받는다', () => {
  render(<App random={() => 0} />)
  openDrawer()
  fireEvent.keyDown(document.activeElement!, { key: 'Escape' })

  type(Array.from(builtinTexts[0]!.source)[0]!)

  expect(document.querySelectorAll('.char[data-state="correct"]')).toHaveLength(1)
})

const cards = () => within(drawer()).getAllByRole('listitem')
const card = (title: string) =>
  cards().find((item) => within(item).queryByRole('button', { name: title }) !== null)!

/** a가 문서에서 b보다 앞에 있는지 */
const precedes = (a: Element, b: Element) =>
  (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0

test('서랍은 위에서부터 언어 탭, 코드 언어 선택, 아무 글이나 시작, 글 카드 목록 순서다', () => {
  render(<App random={() => 0} />)
  openDrawer()
  fireEvent.click(within(drawer()).getByRole('tab', { name: '코드' }))

  const tabs = within(drawer()).getByRole('tablist', { name: '언어' })
  const codeLanguages = within(drawer()).getByRole('radiogroup', { name: '코드 언어' })
  const random = within(drawer()).getByRole('button', { name: '아무 글이나 시작' })
  const list = within(drawer()).getByRole('list')

  expect(within(tabs).getAllByRole('tab').map((tab) => tab.textContent)).toEqual([
    '한국어',
    '영어',
    '코드',
  ])
  expect(precedes(tabs, codeLanguages)).toBe(true)
  expect(precedes(codeLanguages, random)).toBe(true)
  expect(precedes(random, list)).toBe(true)
})

test.each([
  ['한국어', builtinTexts],
  ['영어', builtinEnglishTexts],
] as const)('%s 글 카드는 제목, 글자 수, 첫머리 미리보기를 보여주고 작가는 없다', (tab, texts) => {
  render(<App random={() => 0} />)
  openDrawer()
  fireEvent.click(within(drawer()).getByRole('tab', { name: tab }))

  expect(cards()).toHaveLength(texts.length)
  for (const text of texts) {
    const shown = card(text.title).textContent!
    expect(shown).toContain(`${Array.from(text.source).length}자`)
    // 미리보기는 원문의 첫머리다. 줄바꿈은 공백 한 칸으로 보인다.
    expect(shown).toContain(text.source.replace(/\s+/g, ' ').slice(0, 20))
    expect(shown).not.toContain(text.author)
  }
})

test('코드 글 카드는 제목, 줄 수, 첫 줄 미리보기를 보여준다', () => {
  render(<App random={() => 0} />)
  openDrawer()
  fireEvent.click(within(drawer()).getByRole('tab', { name: '코드' }))

  for (const text of builtinCTexts) {
    const shown = card(text.title).textContent!
    // 빈 줄도 센다. 편집기 화면의 마지막 줄 번호와 같다.
    expect(shown).toContain(`${text.source.split('\n').length}줄`)
    expect(shown).toContain(text.source.split('\n')[0])
  }
})

test('지금 치는 글의 카드에 표시가 있다', () => {
  render(<App random={() => 0} />)
  openDrawer()

  const current = within(card(builtinTexts[0]!.title)).getByRole('button')
  expect(current.getAttribute('aria-current')).toBe('true')
  expect(current.textContent).toContain('지금 치는 글')
  const other = within(card(builtinTexts[1]!.title)).getByRole('button')
  expect(other.getAttribute('aria-current')).toBeNull()
  expect(other.textContent).not.toContain('지금 치는 글')
})

test('언어 탭은 화살표 키로 옮겨 다니고, Tab으로는 골라진 탭 하나에만 간다', () => {
  render(<App random={() => 0} />)
  openDrawer()
  const tab = (name: string) => within(drawer()).getByRole('tab', { name })

  // 열리면 골라진 탭에 초점이 있다.
  expect(document.activeElement).toBe(tab('한국어'))
  expect([tab('한국어'), tab('영어'), tab('코드')].map((t) => t.tabIndex)).toEqual([0, -1, -1])

  fireEvent.keyDown(tab('한국어'), { key: 'ArrowRight' })
  expect(document.activeElement).toBe(tab('영어'))
  fireEvent.keyDown(tab('영어'), { key: 'ArrowRight' })
  fireEvent.keyDown(tab('코드'), { key: 'ArrowRight' })
  expect(document.activeElement).toBe(tab('한국어'))
  fireEvent.keyDown(tab('한국어'), { key: 'ArrowLeft' })
  expect(document.activeElement).toBe(tab('코드'))
  // 초점이 옮겨 간 탭이 골라진 탭이 되어, Tab으로는 그 탭 하나에만 간다.
  expect([tab('한국어'), tab('영어'), tab('코드')].map((t) => t.tabIndex)).toEqual([-1, -1, 0])
})

test('←→로 언어 탭을 옮기면 그 언어가 골라지고 그 목록이 바로 보인다', () => {
  render(<App random={() => 0} />)
  openDrawer()
  const tab = (name: string) => within(drawer()).getByRole('tab', { name })

  fireEvent.keyDown(tab('한국어'), { key: 'ArrowRight' })

  expect(tab('영어').getAttribute('aria-selected')).toBe('true')
  expect(document.activeElement).toBe(tab('영어'))
  expect(cardButton(builtinEnglishTexts[0]!.title)).toBeDefined()

  fireEvent.keyDown(tab('영어'), { key: 'Home' })
  expect(tab('한국어').getAttribute('aria-selected')).toBe('true')
  expect(cardButton(builtinTexts[0]!.title)).toBeDefined()

  fireEvent.keyDown(tab('한국어'), { key: 'End' })
  expect(tab('코드').getAttribute('aria-selected')).toBe('true')
  expect(document.activeElement).toBe(tab('코드'))
})

test('→→ 뒤 ↓는 C/Java 줄로, 이어서 ↓↓는 코드 글 카드로 간다', () => {
  render(<App random={() => 0} />)
  openDrawer()

  press('ArrowRight')
  press('ArrowRight')
  press('ArrowDown')
  expect(document.activeElement).toBe(codeRadio('C'))

  press('ArrowDown')
  press('ArrowDown')
  expect(document.activeElement).toBe(cardButton(builtinCTexts[0]!.title))
})

test('코드 탭으로 옮기면 마지막에 고른 코드 언어의 목록이 보인다', () => {
  render(<App random={() => 0} />)
  openDrawer()
  fireEvent.click(tabNamed('코드'))
  fireEvent.click(codeRadio('Java'))
  tabNamed('코드').focus()

  press('ArrowLeft')
  press('ArrowRight')

  expect(codeRadio('Java').checked).toBe(true)
  expect(cardButton(builtinJavaTexts[0]!.title)).toBeDefined()
})

/** 지금 초점이 있는 곳에서 키를 누른다. */
const press = (key: string) => fireEvent.keyDown(document.activeElement!, { key })
const tabNamed = (name: string) => within(drawer()).getByRole('tab', { name })
const randomButton = () => within(drawer()).getByRole('button', { name: '아무 글이나 시작' })
const cardButton = (title: string) => within(drawer()).getByRole('button', { name: title })
const codeRadio = (name: string) =>
  within(within(drawer()).getByRole('radiogroup', { name: '코드 언어' })).getByRole<HTMLInputElement>(
    'radio',
    { name },
  )

test('↓는 탭 줄에서 아무 글이나 시작, 글 카드로 한 칸씩 내려가고 ↑는 거꾸로 올라온다', () => {
  render(<App random={() => 0} />)
  openDrawer()
  expect(document.activeElement).toBe(tabNamed('한국어'))

  press('ArrowDown')
  expect(document.activeElement).toBe(randomButton())
  press('ArrowDown')
  expect(document.activeElement).toBe(cardButton(builtinTexts[0]!.title))
  press('ArrowDown')
  expect(document.activeElement).toBe(cardButton(builtinTexts[1]!.title))

  press('ArrowUp')
  press('ArrowUp')
  expect(document.activeElement).toBe(randomButton())
  press('ArrowUp')
  expect(document.activeElement).toBe(tabNamed('한국어'))
})

test('목록 끝에서 ↓, 탭 줄에서 ↑를 더 누르면 그 자리에 멈춘다', () => {
  render(<App random={() => 0} />)
  openDrawer()

  press('ArrowUp')
  expect(document.activeElement).toBe(tabNamed('한국어'))

  for (let i = 0; i < builtinTexts.length + 3; i++) press('ArrowDown')
  expect(document.activeElement).toBe(cardButton(builtinTexts.at(-1)!.title))
})

test('코드 탭에서는 ↓가 탭 줄 다음에 C/Java 줄로 가고, ↑↓는 C와 Java를 바꾸지 않는다', () => {
  render(<App random={() => 0} />)
  openDrawer()
  fireEvent.click(tabNamed('코드'))
  tabNamed('코드').focus()
  const shown = currentSource()

  press('ArrowDown')
  expect(document.activeElement).toBe(codeRadio('C'))
  press('ArrowDown')
  expect(document.activeElement).toBe(randomButton())
  press('ArrowUp')
  expect(document.activeElement).toBe(codeRadio('C'))
  press('ArrowUp')
  expect(document.activeElement).toBe(tabNamed('코드'))

  expect(codeRadio('C').checked).toBe(true)
  expect(currentSource()).toBe(shown)
})

test('C/Java 줄에서 ←→는 C와 Java를 바꾼다', () => {
  render(<App random={() => 0} />)
  openDrawer()
  fireEvent.click(tabNamed('코드'))
  codeRadio('C').focus()

  press('ArrowRight')
  expect(codeRadio('Java').checked).toBe(true)
  expect(document.activeElement).toBe(codeRadio('Java'))
  expect(currentSource()).toContain(builtinJavaTexts[0]!.source.split('\n')[0])

  press('ArrowLeft')
  expect(codeRadio('C').checked).toBe(true)
  expect(document.activeElement).toBe(codeRadio('C'))
})

test('글 카드에서 Enter를 누르면 그 글로 새 판이 시작되고 바로 칠 수 있다', () => {
  render(<App random={() => 0} />)
  openDrawer()
  const target = builtinTexts[1]!
  press('ArrowDown')
  press('ArrowDown')
  press('ArrowDown')
  expect(document.activeElement).toBe(cardButton(target.title))

  press('Enter')

  expect(queryDrawer()).toBeNull()
  expect(currentSource()).toBe(target.source)
  expect(document.activeElement).toBe(practiceInput())
})

test('아무 글이나 시작에서 Enter를 누르면 무작위 글로 새 판이 시작된다', () => {
  render(<App random={() => 0.999} />)
  openDrawer()
  press('ArrowDown')

  press('Enter')

  expect(queryDrawer()).toBeNull()
  expect(currentSource()).toBe(builtinTexts.at(-1)!.source)
  expect(document.activeElement).toBe(practiceInput())
})

test('닫기 버튼에서 ↓를 누르면 골라진 언어 탭으로 간다', () => {
  render(<App random={() => 0} />)
  openDrawer()
  within(drawer()).getByRole('button', { name: '닫기' }).focus()

  press('ArrowDown')

  expect(document.activeElement).toBe(tabNamed('한국어'))
})

test('서랍 아래쪽에 ←→ 언어 · ↑↓ 고르기 · Enter 시작 안내가 키캡으로 있다', () => {
  render(<App random={() => 0} />)
  openDrawer()

  const guide = within(drawer()).getByText(/고르기/, { selector: 'p' })
  expect(guide.textContent!.replace(/\s+/g, ' ').trim()).toBe('←→ 언어 · ↑↓ 고르기 · Enter 시작')
  const keys = Array.from(guide.querySelectorAll('kbd'))
  expect(keys.map((key) => key.textContent)).toEqual(['←', '→', '↑', '↓', 'Enter'])
  expect(keys.map((key) => key.getAttribute('aria-label'))).toEqual([
    '왼쪽',
    '오른쪽',
    '위',
    '아래',
    null,
  ])
})
