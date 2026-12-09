import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, expect, test } from 'vitest'
import type { Clock } from './clock'
import { Practice } from './Practice'

// 키 안내의 키 이름은 <kbd>(키캡)로 그린다. 문구와 선택지는 그대로다.

afterEach(cleanup)

const clock: Clock = { now: () => 0, every: () => () => {} }
const SOURCE = '죽는 날까지'

function setup(onOpenList?: () => void) {
  render(<Practice source={SOURCE} clock={clock} onOpenList={onOpenList} />)
  const input = screen.getByLabelText<HTMLInputElement>('연습 입력')
  return {
    input,
    type: (text: string) =>
      fireEvent.input(input, { target: { value: text }, data: text, inputType: 'insertText' }),
  }
}

const keycaps = (root: HTMLElement) =>
  Array.from(root.querySelectorAll('kbd')).map((kbd) => kbd.textContent)

test('결과 아래 키 안내의 키 이름은 키캡이고, 문구는 그대로다', () => {
  const { type } = setup(() => {})
  type(SOURCE)

  const guide = document.querySelector<HTMLElement>('.result-guide')!
  expect(keycaps(guide)).toEqual(['Enter', 'Tab', 'Enter', 'Esc'])
  expect(guide.textContent).toBe('Enter 다음 글 · Tab, Enter 처음부터 다시 · Esc 글 목록')
})

test('글 목록을 열 길이 없으면 결과 아래 안내에 Esc가 없다', () => {
  const { type } = setup()
  type(SOURCE)

  const guide = document.querySelector<HTMLElement>('.result-guide')!
  expect(keycaps(guide)).toEqual(['Enter', 'Tab', 'Enter'])
  expect(guide.textContent).toBe('Enter 다음 글 · Tab, Enter 처음부터 다시')
})

test('입력 없이 그만둔 결과 자리의 안내도 키캡이다', () => {
  const { input } = setup(() => {})
  fireEvent.keyDown(input, { key: 'Escape' })
  fireEvent.keyDown(input, { key: 'ArrowDown' })
  fireEvent.keyDown(input, { key: 'ArrowDown' })
  fireEvent.keyDown(input, { key: 'ArrowDown' })
  fireEvent.keyDown(input, { key: 'Enter' })

  const guide = document.querySelector<HTMLElement>('.result-guide')!
  expect(keycaps(guide)).toEqual(['Enter', 'Tab', 'Enter', 'Esc'])
})

test('상태 막대의 Esc 일시정지 안내는 키캡이다', () => {
  setup()

  const bar = within(screen.getByRole('region', { name: '상태 막대' }))
  expect(bar.getByText('Esc').tagName).toBe('KBD')
})

test('Esc 메뉴의 선택지와 순서는 그대로다', () => {
  const { input, type } = setup(() => {})
  type('죽')
  fireEvent.keyDown(input, { key: 'Escape' })

  const menu = screen.getByRole('group', { name: '일시정지 메뉴' })
  expect(within(menu).getAllByRole('button').map((b) => b.textContent)).toEqual([
    '이어 하기',
    '처음부터 다시',
    '글 목록',
    '그만두기',
  ])
})

test('Esc 메뉴가 열리면 단추 줄 아래에 키캡 조작 안내가 있고, 닫히면 없다', () => {
  const { input, type } = setup(() => {})
  type('죽')
  expect(document.querySelector('.pause-menu-guide')).toBeNull()

  fireEvent.keyDown(input, { key: 'Escape' })

  const hint = document.querySelector<HTMLElement>('.pause-menu-guide')!
  expect(hint.textContent).toBe('←→ 고르기 · Enter 실행')
  expect(keycaps(hint)).toEqual(['←', '→', 'Enter'])
  expect(within(hint).getByText('←').getAttribute('aria-label')).toBe('왼쪽')
  expect(within(hint).getByText('→').getAttribute('aria-label')).toBe('오른쪽')
  const menu = screen.getByRole('group', { name: '일시정지 메뉴' })
  expect(menu.compareDocumentPosition(hint) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()

  fireEvent.keyDown(input, { key: 'x' }) // 아무 키나 눌러 이어 하기
  expect(document.querySelector('.pause-menu-guide')).toBeNull()
})
