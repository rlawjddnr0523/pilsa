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

test('무작위로 다시 고르면 이미 시작한 글은 빠진다', () => {
  render(<App random={() => 0} />)
  expect(currentSource()).toBe(builtinTexts[0]!.source)

  fireEvent.click(screen.getByRole('button', { name: '글 목록' }))
  fireEvent.click(screen.getByRole('button', { name: '무작위로 시작' }))

  expect(currentSource()).toBe(builtinTexts[1]!.source)
})

const practiceInput = () => screen.getByLabelText<HTMLInputElement>('연습 입력')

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

test('자주 틀린 자모는 이번 세션에 친 판들의 오타 쌍 전체에서 센다', () => {
  render(<App random={() => 0} />)
  // 첫 판 '죽는 …'에서 '줏'(ㄱ→ㅅ)을 치고 그만둔다.
  type('줏')
  fireEvent.keyDown(practiceInput(), { key: 'Escape' })
  fireEvent.click(screen.getByRole('button', { name: '그만두기' }))
  expect(frequentJamo()).toEqual(['ㄱ 1번'])

  // 다음 판 '나 보기가 …'에서 '너'(ㅏ→ㅓ), 공백, '보', '긱'(ㄱ 더 침), '거'(ㅏ→ㅓ)를 치고 그만둔다.
  fireEvent.keyDown(practiceInput(), { key: 'Enter' })
  type('너 보긱거')
  fireEvent.keyDown(practiceInput(), { key: 'Escape' })
  fireEvent.click(screen.getByRole('button', { name: '그만두기' }))

  expect(frequentJamo()).toEqual(['ㅏ 2번', 'ㄱ 1번'])
})
