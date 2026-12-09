import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, expect, test } from 'vitest'
import { App } from './App'
import { builtinTexts } from './builtin-texts'

// 판이 끝나거나 그만두면 결과가 연습 화면 위의 결과 창(대화 상자)에 뜬다.

afterEach(cleanup)

const input = () => screen.getByLabelText<HTMLInputElement>('연습 입력')
const modal = () => screen.queryByRole('dialog', { name: '결과' })
const drawer = () => screen.queryByRole('dialog', { name: '글 목록' })
const currentSource = () => within(screen.getByRole('main')).getAllByRole('paragraph')[0]!.textContent

/** 조합 없이 글자를 확정해 넣는다. */
function type(text: string) {
  fireEvent.input(input(), { target: { value: text }, data: text, inputType: 'insertText' })
}
/** 지금 초점이 있는 곳에서 키를 누른다. */
const press = (key: string) => fireEvent.keyDown(document.activeElement!, { key })

function finish() {
  render(<App random={() => 0} />)
  type(builtinTexts[0]!.source)
}

test('판이 끝나면 결과 창이 뜨고 초점이 그 안으로 간다', () => {
  finish()

  const dialog = modal()!
  expect(dialog).not.toBeNull()
  expect(dialog.contains(document.activeElement)).toBe(true)
})

test('결과 창에는 두 칸의 내용과 키 안내가 있고 닫기 단추는 없다', () => {
  finish()

  const dialog = within(modal()!)
  expect(dialog.getByText('타수')).toBeDefined()
  expect(dialog.getByText('정확도')).toBeDefined()
  expect(dialog.queryByRole('button')).toBeNull()
  expect(modal()!.querySelector('.result-guide')).not.toBeNull()
})

test('뒤의 글 틀은 남아 있지만 결과 창이 떠 있는 동안 누를 수 없다', () => {
  finish()

  const sheet = document.querySelector('.sheet')!
  expect(sheet).not.toBeNull()
  expect(sheet.hasAttribute('inert')).toBe(true)
  expect(modal()!.closest('.sheet')).toBeNull()
})

test('위쪽 막대는 누를 수 없게 막지 않는다', () => {
  finish()

  expect(screen.getByRole('button', { name: '글 목록' }).closest('[inert]')).toBeNull()
})

test('판이 끝나기 전에는 결과 창이 없고 글 틀도 막혀 있지 않다', () => {
  render(<App random={() => 0} />)

  expect(modal()).toBeNull()
  expect(document.querySelector('.sheet')!.hasAttribute('inert')).toBe(false)
})

test('바깥(막)을 눌러도 닫히지 않고 초점도 결과 창에 남는다', () => {
  finish()

  fireEvent.click(screen.getByTestId('result-backdrop'))

  expect(modal()).not.toBeNull()
  expect(modal()!.contains(document.activeElement)).toBe(true)
})

test('결과 창 안에서 Enter는 다음 글을 시작하고 결과 창이 사라진다', () => {
  finish()

  press('Enter')

  expect(modal()).toBeNull()
  expect(currentSource()).toBe(builtinTexts[1]!.source.slice(0, currentSource()!.length))
  expect(document.querySelector('.sheet')!.hasAttribute('inert')).toBe(false)
})

test('Tab 다음 Enter는 같은 글을 처음부터 다시 시작한다', () => {
  finish()

  press('Tab')
  expect(modal()).not.toBeNull()
  press('Enter')

  expect(modal()).toBeNull()
  expect(document.activeElement).toBe(input())
})

test('Esc는 글 목록 서랍을 열고, 서랍을 고르지 않고 닫으면 결과 창으로 초점이 돌아온다', () => {
  finish()

  press('Escape')
  expect(drawer()).not.toBeNull()
  expect(modal()).not.toBeNull()

  press('Escape')
  expect(drawer()).toBeNull()
  expect(modal()).not.toBeNull()
  expect(modal()!.contains(document.activeElement)).toBe(true)

  // 돌아온 뒤에도 결과 창의 키가 그대로 듣는다.
  press('Enter')
  expect(modal()).toBeNull()
})

test('서랍이 열려 있는 동안에는 결과 창의 키가 듣지 않는다', () => {
  finish()
  press('Escape')

  fireEvent.keyDown(input(), { key: 'Enter' })

  expect(drawer()).not.toBeNull()
  expect(modal()).not.toBeNull()
})

test('그만둔 판의 부분 결과도 결과 창 안에 있다', () => {
  render(<App random={() => 0} />)
  type(Array.from(builtinTexts[0]!.source)[0]!)
  fireEvent.keyDown(input(), { key: 'Escape' })
  fireEvent.click(screen.getByRole('button', { name: '그만두기' }))

  expect(within(modal()!).getByText('부분 결과')).toBeDefined()
  expect(modal()!.contains(document.activeElement)).toBe(true)
})

test('입력 없이 그만둔 판의 안내도 결과 창 안에 있다', () => {
  render(<App random={() => 0} />)
  fireEvent.keyDown(input(), { key: 'Escape' })
  fireEvent.click(screen.getByRole('button', { name: '그만두기' }))

  expect(within(modal()!).getByText('친 글자가 없어 결과가 없습니다')).toBeDefined()
  expect(modal()!.contains(document.activeElement)).toBe(true)
})

test('결과 창의 이름은 화면에 보이는 결과 제목이 맡는다', () => {
  finish()

  const heading = within(modal()!).getByRole('heading', { name: '결과' })
  expect(modal()!.getAttribute('aria-labelledby')).toBe(heading.id)
})

test('결과 창은 aria-modal을 붙이지 않는다(위쪽 막대가 쓸 수 있다)', () => {
  finish()

  expect(modal()!.hasAttribute('aria-modal')).toBe(false)
})

test('결과 창이 떠 있는 동안 숨은 입력란은 보조 기술에 닿지 않고, 다시 시작하면 돌아온다', () => {
  finish()
  expect(input().hasAttribute('inert')).toBe(true)

  press('Tab')
  press('Enter')

  expect(modal()).toBeNull()
  expect(input().hasAttribute('inert')).toBe(false)
  expect(document.activeElement).toBe(input())
})

test('다시 시작한 뒤 바로 칠 수 있다', () => {
  finish()

  press('Tab')
  press('Enter')
  type(Array.from(builtinTexts[0]!.source)[0]!)

  expect(document.querySelectorAll('.char[data-state="correct"]')).toHaveLength(1)
})

/** 위쪽 막대의 글 목록 버튼으로 서랍을 열고 고르지 않고 Esc로 닫는다. */
function openFromTopBarAndEscape() {
  const button = screen.getByRole('button', { name: '글 목록' })
  fireEvent.click(button)
  expect(drawer()).not.toBeNull()
  fireEvent.keyDown(document.activeElement!, { key: 'Escape' })
  expect(drawer()).toBeNull()
  return button
}

test('결과 창에서 위쪽 막대의 글 목록 버튼으로 연 서랍을 그냥 닫으면 초점이 그 버튼으로 가고 결과 창은 남는다', () => {
  finish()

  const button = openFromTopBarAndEscape()

  expect(document.activeElement).toBe(button)
  expect(modal()).not.toBeNull()
})

test('위쪽 막대 버튼으로 돌아온 초점에서도 Enter는 다음 글이다', () => {
  finish()
  openFromTopBarAndEscape()

  press('Enter')

  expect(modal()).toBeNull()
  expect(document.activeElement).toBe(input())
})

test('위쪽 막대 버튼으로 돌아온 초점에서도 Tab 다음 Enter는 처음부터 다시이고 바로 칠 수 있다', () => {
  finish()
  openFromTopBarAndEscape()

  press('Tab')
  press('Enter')

  expect(modal()).toBeNull()
  expect(document.activeElement).toBe(input())
  type(Array.from(builtinTexts[0]!.source)[0]!)
  expect(document.querySelectorAll('.char[data-state="correct"]')).toHaveLength(1)
})
