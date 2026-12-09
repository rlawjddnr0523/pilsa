import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { App } from './App'
import { builtinTexts } from './builtin-texts'

/** 테마를 기억하는 localStorage 키. 페이지가 그려지기 전에 테마를 정하는 index.html의 스크립트와 같다. */
const STORAGE_KEY = 'pilsa-theme'

/** 컴퓨터의 밝은/어두운 설정을 흉내 낸다. jsdom에는 matchMedia가 없다. */
function setSystemTheme(theme: 'light' | 'dark') {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query === '(prefers-color-scheme: light)' ? theme === 'light' : false,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }))
}

beforeEach(() => {
  localStorage.clear()
  delete document.documentElement.dataset.theme
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const topBar = () => within(screen.getByRole('banner'))
const switchTo = (theme: 'light' | 'dark') =>
  topBar().queryByRole('button', { name: `${theme === 'light' ? '밝은' : '어두운'} 테마로 바꾸기` })
const shownTheme = () => document.documentElement.dataset.theme

test.each([
  ['dark', 'light'],
  ['light', 'dark'],
] as const)('처음 열면 시스템 설정(%s)을 따르고, 스위치는 %s 테마로 바꾸자고 알려준다', (system, other) => {
  setSystemTheme(system)

  render(<App random={() => 0} />)

  expect(switchTo(other)).not.toBeNull()
  expect(switchTo(system)).toBeNull()
})

test('테마 스위치를 누르면 테마가 바뀌고 스위치 이름도 반대 테마로 바뀐다', () => {
  setSystemTheme('dark')
  render(<App random={() => 0} />)

  fireEvent.click(switchTo('light')!)

  expect(shownTheme()).toBe('light')
  expect(switchTo('dark')).not.toBeNull()
  expect(switchTo('light')).toBeNull()

  fireEvent.click(switchTo('dark')!)

  expect(shownTheme()).toBe('dark')
  expect(switchTo('light')).not.toBeNull()
})

test('고른 테마는 다시 열어도 남고, 시스템 설정보다 우선한다', () => {
  setSystemTheme('dark')
  const first = render(<App random={() => 0} />)
  fireEvent.click(switchTo('light')!)
  first.unmount()
  delete document.documentElement.dataset.theme

  render(<App random={() => 0} />)

  expect(shownTheme()).toBe('light')
  expect(switchTo('dark')).not.toBeNull()
})

test('기억한 값이 엉뚱하면 무시하고 시스템 설정을 따른다', () => {
  setSystemTheme('light')
  localStorage.setItem(STORAGE_KEY, 'purple')

  render(<App random={() => 0} />)

  expect(switchTo('dark')).not.toBeNull()
  expect(shownTheme()).toBeUndefined()
})

test('저장소를 쓸 수 없어도 스위치는 동작한다', () => {
  setSystemTheme('dark')
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
    throw new DOMException('denied', 'SecurityError')
  })
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new DOMException('denied', 'SecurityError')
  })
  render(<App random={() => 0} />)

  fireEvent.click(switchTo('light')!)

  expect(shownTheme()).toBe('light')
  expect(switchTo('dark')).not.toBeNull()
})

test('스위치는 키보드로 누를 수 있는 단추이고 SVG 아이콘만 그린다', () => {
  setSystemTheme('dark')
  render(<App random={() => 0} />)

  const button = switchTo('light')!

  expect(button.tagName).toBe('BUTTON')
  expect(button.querySelector('svg')).not.toBeNull()
  expect(button.textContent).toBe('')
})

const pauseGuide = () => screen.queryByText('클릭하거나 아무 키나 눌러 계속')

test('스위치를 누른 뒤 아무 키나 누르면 판 입력으로 돌아와 이어 치고, 판은 그대로다', () => {
  setSystemTheme('dark')
  render(<App random={() => 0} />)
  const input = screen.getByLabelText<HTMLInputElement>('연습 입력')
  const first = Array.from(builtinTexts[0]!.source)[0]!
  fireEvent.input(input, { target: { value: first }, data: first, inputType: 'insertText' })
  const button = switchTo('light')!
  button.focus() // jsdom의 click은 포커스를 옮기지 않는다
  fireEvent.click(button)
  expect(pauseGuide()).not.toBeNull()

  fireEvent.keyDown(button, { key: 'a' })

  expect(document.activeElement).toBe(input)
  expect(pauseGuide()).toBeNull()
  expect(screen.getByRole('paragraph').textContent).toBe(builtinTexts[0]!.source)
})

/** 판을 한 글자 친 뒤 초점이 스위치에 있고 판이 멈춘 상태를 만든다. 마우스로 눌렀다면 pointerdown과 click을 보낸다. */
function pressSwitch(by: 'keyboard' | 'mouse') {
  const input = screen.getByLabelText<HTMLInputElement>('연습 입력')
  const first = Array.from(builtinTexts[0]!.source)[0]!
  fireEvent.input(input, { target: { value: first }, data: first, inputType: 'insertText' })
  const button = switchTo('light')!
  if (by === 'mouse') fireEvent.pointerDown(button)
  act(() => button.focus()) // jsdom의 click은 포커스를 옮기지 않는다
  if (by === 'mouse') fireEvent.click(button)
  expect(pauseGuide()).not.toBeNull()
  return { input, button }
}

test.each(['Enter', ' '])(
  '키보드 초점이 있는 스위치 위의 %j 키는 막히지 않아 스위치가 눌리고, 판은 그대로 멈춰 있다',
  (key) => {
    setSystemTheme('dark')
    render(<App random={() => 0} />)
    const { input, button } = pressSwitch('keyboard')

    const notPrevented = fireEvent.keyDown(button, { key })

    expect(notPrevented).toBe(true)
    expect(document.activeElement).toBe(button)
    expect(document.activeElement).not.toBe(input)
    expect(pauseGuide()).not.toBeNull()
  },
)

test('키보드로 스위치를 누른 다음 글자 키는 판 입력으로 돌아간다', () => {
  setSystemTheme('dark')
  render(<App random={() => 0} />)
  const { input, button } = pressSwitch('keyboard')
  fireEvent.keyDown(button, { key: 'Enter' })

  fireEvent.keyDown(button, { key: 'a' })

  expect(document.activeElement).toBe(input)
  expect(pauseGuide()).toBeNull()
})

test.each(['Enter', ' '])(
  '마우스로 스위치를 누른 뒤 남은 초점에서 %j 키는 스위치를 다시 누르지 않고 판으로 돌아간다',
  (key) => {
    setSystemTheme('dark')
    render(<App random={() => 0} />)
    const { input, button } = pressSwitch('mouse')

    const notPrevented = fireEvent.keyDown(button, { key })

    expect(notPrevented).toBe(false)
    expect(document.activeElement).toBe(input)
    expect(pauseGuide()).toBeNull()
  },
)

test('마우스로 누른 적이 있어도 그 뒤 키보드로 초점을 옮긴 스위치는 다시 키로 눌린다', () => {
  setSystemTheme('dark')
  render(<App random={() => 0} />)
  const { button } = pressSwitch('mouse')
  fireEvent.keyDown(button, { key: ' ' }) // 마우스 뒤 첫 키는 판으로 돌려보낸다
  act(() => button.focus())

  const notPrevented = fireEvent.keyDown(button, { key: 'Enter' })

  expect(notPrevented).toBe(true)
  expect(document.activeElement).toBe(button)
})

test.each(['Enter', ' '])(
  '스위치가 아닌 단추(글 목록) 위의 %j 키는 지금처럼 막히고 판으로 돌아간다',
  (key) => {
    setSystemTheme('dark')
    render(<App random={() => 0} />)
    const { input } = pressSwitch('keyboard')
    const listButton = topBar().getByRole('button', { name: '글 목록' })
    act(() => listButton.focus())

    const notPrevented = fireEvent.keyDown(listButton, { key })

    expect(notPrevented).toBe(false)
    expect(document.activeElement).toBe(input)
  },
)

/** 키를 지금 초점이 있는 곳에 보낸다. 초점이 없으면 body에 보낸다. */
const pressKey = (key: string) => fireEvent.keyDown(document.activeElement ?? document.body, { key })

test('마우스로 스위치를 누른 뒤 Tab, Enter는 테마를 또 바꾸지 않고 처음부터 다시 한다', () => {
  setSystemTheme('dark')
  render(<App random={() => 0} />)
  pressSwitch('mouse') // 마우스로 눌러 테마가 바뀐다
  expect(switchTo('dark')).not.toBeNull()

  pressKey('Tab')
  pressKey('Enter')

  expect(switchTo('dark')).not.toBeNull()
  expect(screen.getAllByText(/./, { selector: '.char' })[0]!.getAttribute('data-state')).toBe('pending')
  expect(pauseGuide()).toBeNull()
})

test('마우스로 스위치를 누른 뒤 Esc, Enter는 테마를 또 바꾸지 않고 메뉴의 이어 하기를 실행한다', () => {
  setSystemTheme('dark')
  render(<App random={() => 0} />)
  const { input } = pressSwitch('mouse')
  expect(switchTo('dark')).not.toBeNull()

  pressKey('Escape')
  expect(screen.getByRole('group', { name: '일시정지 메뉴' })).not.toBeNull()
  pressKey('Enter')

  expect(switchTo('dark')).not.toBeNull()
  expect(pauseGuide()).toBeNull()
  expect(document.activeElement).toBe(input)
})

test('키보드로 초점을 옮긴 스위치는 Tab을 눌러도 Enter로 계속 눌린다', () => {
  setSystemTheme('dark')
  render(<App random={() => 0} />)
  const { button } = pressSwitch('keyboard')

  pressKey('Tab')
  const notPrevented = fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Enter' })

  expect(notPrevented).toBe(true)
  expect(document.activeElement).toBe(button)
})
