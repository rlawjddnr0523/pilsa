import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, expect, test } from 'vitest'
import { App } from './App'
import { builtinTexts } from './builtin-texts'

afterEach(cleanup)

function currentSource(): string {
  return screen.getByRole('paragraph').textContent ?? ''
}

test('앱이 본문 영역을 그린다', () => {
  render(<App />)

  expect(screen.getByRole('main')).toBeDefined()
})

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
