import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'vitest'
import { App } from './App'
import { builtinEnglishTexts } from './builtin-english-texts'
import { builtinTexts } from './builtin-texts'

// 키보드만으로 글 목록 서랍을 여는 길: Esc 메뉴의 "글 목록", 메뉴의 ↑↓·Enter, 결과 화면의 Esc.

afterEach(cleanup)

const input = () => screen.getByLabelText<HTMLInputElement>('연습 입력')
const menu = () => screen.queryByRole('group', { name: '일시정지 메뉴' })
const menuItem = (name: string) => within(menu()!).getByRole('button', { name })
const drawer = () => screen.queryByRole('dialog', { name: '글 목록' })
const result = () => screen.queryByRole('dialog', { name: '결과' })
const guide = () => screen.queryByText('클릭하거나 아무 키나 눌러 계속')
const currentSource = () => within(screen.getByRole('main')).getByRole('paragraph').textContent
const selectedItem = () =>
  within(menu()!)
    .getAllByRole('button')
    .filter((button) => button.getAttribute('aria-current') === 'true')
    .map((button) => button.textContent)

/** 조합 없이 글자를 확정해 넣는다. */
function type(text: string) {
  fireEvent.input(input(), { target: { value: text }, data: text, inputType: 'insertText' })
}
const key = (name: string, init: KeyboardEventInit = {}) =>
  fireEvent.keyDown(input(), { key: name, ...init })

const firstChar = (source: string) => Array.from(source)[0]!

/** 한 글자 치고 Esc로 메뉴를 연다. */
function openMenu() {
  type(firstChar(builtinTexts[0]!.source))
  key('Escape')
  expect(menu()).not.toBeNull()
}

/** 메뉴에서 "글 목록"을 골라 Enter로 서랍을 연다. */
function openDrawerFromMenu() {
  key('ArrowDown')
  key('ArrowDown')
  key('Enter')
  expect(drawer()).not.toBeNull()
}

describe('Esc 메뉴의 선택지', () => {
  test('이어 하기 / 처음부터 다시 / 글 목록 / 그만두기 순서이고, 열리면 이어 하기가 골라져 있다', () => {
    render(<App random={() => 0} />)

    openMenu()

    expect(within(menu()!).getAllByRole('button').map((button) => button.textContent)).toEqual([
      '이어 하기',
      '처음부터 다시',
      '글 목록',
      '그만두기',
    ])
    expect(selectedItem()).toEqual(['이어 하기'])
  })

  test('↓와 ↑로 골라진 항목을 옮기고, 끝에서 더 누르면 반대쪽 끝으로 간다. 메뉴는 열려 있다', () => {
    render(<App random={() => 0} />)
    openMenu()

    key('ArrowDown')
    expect(selectedItem()).toEqual(['처음부터 다시'])
    key('ArrowDown')
    expect(selectedItem()).toEqual(['글 목록'])
    key('ArrowDown')
    expect(selectedItem()).toEqual(['그만두기'])
    key('ArrowDown')
    expect(selectedItem()).toEqual(['이어 하기'])
    key('ArrowUp')
    expect(selectedItem()).toEqual(['그만두기'])
    key('ArrowUp')
    expect(selectedItem()).toEqual(['글 목록'])
    expect(menu()).not.toBeNull()
    expect(guide()).not.toBeNull()
  })

  test('→는 다음 항목, ←는 이전 항목을 고르고, 끝에서 더 누르면 반대쪽 끝으로 간다. 메뉴는 열려 있다', () => {
    render(<App random={() => 0} />)
    openMenu()

    key('ArrowRight')
    expect(selectedItem()).toEqual(['처음부터 다시'])
    key('ArrowRight')
    expect(selectedItem()).toEqual(['글 목록'])
    key('ArrowRight')
    expect(selectedItem()).toEqual(['그만두기'])
    key('ArrowRight')
    expect(selectedItem()).toEqual(['이어 하기'])
    key('ArrowLeft')
    expect(selectedItem()).toEqual(['그만두기'])
    key('ArrowLeft')
    expect(selectedItem()).toEqual(['글 목록'])
    expect(menu()).not.toBeNull()
    expect(guide()).not.toBeNull()
  })

  test('←→와 ↑↓를 섞어도 ↓는 →와, ↑는 ←와 같다', () => {
    render(<App random={() => 0} />)
    openMenu()

    key('ArrowRight')
    key('ArrowDown')
    expect(selectedItem()).toEqual(['글 목록'])
    key('ArrowLeft')
    key('ArrowUp')
    expect(selectedItem()).toEqual(['이어 하기'])
  })

  test('←로 고른 항목을 Enter로 실행한다', () => {
    render(<App random={() => 0} />)
    openMenu()
    key('ArrowLeft') // 그만두기

    key('Enter')
    expect(result()).not.toBeNull()
  })

  test('Tab 다음 Enter는 ←로 고른 항목과 상관없이 처음부터 다시다', () => {
    render(<App random={() => 0} />)
    openMenu()
    key('ArrowLeft') // 그만두기

    key('Tab')
    key('Enter')

    expect(menu()).toBeNull()
    expect(result()).toBeNull()
  })

  test('조합 중의 ←는 항목을 옮기지 않고 그 밖의 키처럼 이어 한다', () => {
    render(<App random={() => 0} />)
    openMenu()

    key('ArrowRight', { isComposing: true })

    expect(menu()).toBeNull()
    expect(guide()).toBeNull()
  })

  test('메뉴를 다시 열면 이어 하기가 골라져 있다', () => {
    render(<App random={() => 0} />)
    openMenu()
    key('ArrowDown')
    key('Escape') // 이어 하기

    key('Escape')

    expect(selectedItem()).toEqual(['이어 하기'])
  })

  test('Enter는 골라진 항목을 실행한다: 이어 하기', () => {
    render(<App random={() => 0} />)
    openMenu()

    key('Enter')

    expect(menu()).toBeNull()
    expect(guide()).toBeNull()
    expect(document.activeElement).toBe(input())
  })

  test('Enter는 골라진 항목을 실행한다: 처음부터 다시', () => {
    render(<App random={() => 0} />)
    openMenu()
    key('ArrowDown')

    key('Enter')

    expect(menu()).toBeNull()
    expect(document.querySelectorAll('.char[data-state="correct"]')).toHaveLength(0)
    expect(currentSource()).toBe(builtinTexts[0]!.source)
  })

  test('Enter는 골라진 항목을 실행한다: 그만두기', () => {
    render(<App random={() => 0} />)
    openMenu()
    key('ArrowUp')

    key('Enter')

    expect(menu()).toBeNull()
    expect(result()).not.toBeNull()
  })

  test('Tab 다음 Enter는 골라진 항목과 상관없이 처음부터 다시다', () => {
    render(<App random={() => 0} />)
    openMenu()
    key('ArrowUp') // 그만두기

    key('Tab')
    key('Enter')

    expect(menu()).toBeNull()
    expect(result()).toBeNull()
    expect(document.querySelectorAll('.char[data-state="correct"]')).toHaveLength(0)
  })

  test('조합 중 글자를 확정하는 Enter는 항목을 실행하지 않는다', () => {
    render(<App random={() => 0} />)
    openMenu()
    key('ArrowUp') // 그만두기

    key('Enter', { isComposing: true })

    // 항목을 실행하지 않는다(그만두지 않는다). 그 밖의 키처럼 이어 할 뿐이다.
    expect(result()).toBeNull()
    expect(menu()).toBeNull()
    expect(guide()).toBeNull()
  })

  test('그 밖의 키는 지금처럼 이어 하기다', () => {
    render(<App random={() => 0} />)
    openMenu()
    key('ArrowDown') // 처음부터 다시

    key('a')

    expect(menu()).toBeNull()
    expect(guide()).toBeNull()
    expect(document.querySelectorAll('.char[data-state="correct"]')).toHaveLength(1)
  })

  test('영어 글에서도 같다', () => {
    render(<App random={() => 0} />)
    fireEvent.click(screen.getByRole('button', { name: '글 목록' }))
    fireEvent.click(within(drawer()!).getByRole('tab', { name: '영어' }))
    fireEvent.click(within(drawer()!).getByRole('button', { name: /아무 글이나 시작/ }))
    expect(currentSource()).toBe(builtinEnglishTexts[0]!.source)
    type(builtinEnglishTexts[0]!.source[0]!)
    key('Escape')

    key('ArrowDown')
    key('ArrowDown')
    expect(selectedItem()).toEqual(['글 목록'])
    key('Enter')

    expect(drawer()).not.toBeNull()
  })
})

describe('Esc 메뉴에서 글 목록 서랍 열기', () => {
  test('글 목록을 고르고 Enter를 누르면 서랍이 열리고, 판은 일시정지 그대로다', () => {
    render(<App random={() => 0} />)
    openMenu()

    openDrawerFromMenu()

    expect(drawer()!.contains(document.activeElement)).toBe(true)
    expect(menu()).not.toBeNull()
    expect(guide()).not.toBeNull()
  })

  test('글 목록 항목을 눌러도 서랍이 열린다', () => {
    render(<App random={() => 0} />)
    openMenu()

    fireEvent.click(menuItem('글 목록'))

    expect(drawer()).not.toBeNull()
  })

  test('서랍을 Esc로 닫으면 메뉴로 돌아가 글 목록이 골라져 있고, 판은 일시정지 그대로다', () => {
    render(<App random={() => 0} />)
    openMenu()
    openDrawerFromMenu()

    fireEvent.keyDown(document.activeElement!, { key: 'Escape' })

    expect(drawer()).toBeNull()
    expect(menu()).not.toBeNull()
    expect(selectedItem()).toEqual(['글 목록'])
    expect(guide()).not.toBeNull()
    expect(document.activeElement).toBe(input())
    // 메뉴가 이어서 키로 움직인다.
    key('ArrowDown')
    expect(selectedItem()).toEqual(['그만두기'])
  })

  test('닫기 버튼과 서랍 바깥 누르기로 닫아도 메뉴로 돌아온다', () => {
    render(<App random={() => 0} />)
    openMenu()
    openDrawerFromMenu()

    fireEvent.click(within(drawer()!).getByRole('button', { name: '닫기' }))

    expect(drawer()).toBeNull()
    expect(selectedItem()).toEqual(['글 목록'])
    expect(document.activeElement).toBe(input())

    key('Enter')
    fireEvent.click(screen.getByTestId('text-drawer-backdrop'))

    expect(drawer()).toBeNull()
    expect(selectedItem()).toEqual(['글 목록'])
    expect(guide()).not.toBeNull()
    expect(document.activeElement).toBe(input())
  })

  test('메뉴로 돌아온 뒤 Enter로 글 목록을 다시 열 수 있다', () => {
    render(<App random={() => 0} />)
    openMenu()
    openDrawerFromMenu()
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' })

    key('Enter')

    expect(drawer()).not.toBeNull()
  })

  test('서랍에서 글을 고르면 그 글로 새 판이 시작되고 바로 칠 수 있다', () => {
    render(<App random={() => 0} />)
    openMenu()
    openDrawerFromMenu()

    const card = within(drawer()!).getByRole('button', { name: new RegExp(builtinTexts[3]!.title) })
    fireEvent.click(card)

    expect(drawer()).toBeNull()
    expect(menu()).toBeNull()
    expect(guide()).toBeNull()
    expect(currentSource()).toBe(builtinTexts[3]!.source)
    expect(document.activeElement).toBe(input())
    type(firstChar(builtinTexts[3]!.source))
    expect(document.querySelectorAll('.char[data-state="correct"]')).toHaveLength(1)
  })

  test('서랍이 열려 있는 동안 메뉴의 키는 받지 않는다', () => {
    render(<App random={() => 0} />)
    openMenu()
    openDrawerFromMenu()

    key('ArrowUp')

    expect(drawer()).not.toBeNull()
    expect(selectedItem()).toEqual(['글 목록'])
  })
})

describe('결과 화면의 Esc', () => {
  function finish() {
    type(builtinTexts[0]!.source)
    expect(result()).not.toBeNull()
  }

  test('결과 아래 키 안내에 "Esc 글 목록"이 있다', () => {
    render(<App random={() => 0} />)

    finish()

    expect(result()!.textContent).toContain('Esc 글 목록')
  })

  test('Esc를 누르면 서랍이 열린다', () => {
    render(<App random={() => 0} />)
    finish()

    key('Escape')

    expect(drawer()).not.toBeNull()
    expect(drawer()!.contains(document.activeElement)).toBe(true)
  })

  test('글을 고르지 않고 닫으면 결과 화면으로 돌아오고 Enter는 다음 글이다', () => {
    render(<App random={() => 0} />)
    finish()
    key('Escape')

    fireEvent.keyDown(document.activeElement!, { key: 'Escape' })

    expect(drawer()).toBeNull()
    expect(result()).not.toBeNull()
    expect(result()!.contains(document.activeElement)).toBe(true)

    key('Enter')
    expect(result()).toBeNull()
    expect(currentSource()).toBe(builtinTexts[1]!.source)
  })

  test('입력 없이 그만둔 결과 화면에서도 Esc로 서랍이 열리고 안내가 있다', () => {
    render(<App random={() => 0} />)
    key('Escape')
    key('ArrowUp')
    key('Enter')
    expect(screen.getByText('친 글자가 없어 결과가 없습니다')).toBeDefined()
    expect(document.querySelector('.result-guide')!.textContent).toContain('Esc 글 목록')

    key('Escape')

    expect(drawer()).not.toBeNull()
  })

  test('글 목록 버튼으로 연 서랍을 닫으면 초점은 지금처럼 글 목록 버튼으로 돌아온다', () => {
    render(<App random={() => 0} />)
    finish()
    const button = within(screen.getByRole('banner')).getByRole('button', { name: '글 목록' })
    button.focus()
    fireEvent.click(button)

    fireEvent.keyDown(document.activeElement!, { key: 'Escape' })

    expect(document.activeElement).toBe(button)
    expect(result()).not.toBeNull()
  })
})

describe('코드 글', () => {
  const entry = { source: 'a\nb\nc', language: 'c' as const }

  test('메뉴의 Enter는 골라진 항목을 실행하고 판 입력이 아니다', () => {
    render(<App testEntry={entry} />)
    type('a')
    key('Enter') // 줄바꿈 입력
    key('Escape')
    const correctBefore = document.querySelectorAll('.char[data-state="correct"]').length
    expect(selectedItem()).toEqual(['이어 하기'])

    key('ArrowDown')
    key('ArrowDown')
    key('Enter')

    expect(drawer()).not.toBeNull()
    expect(menu()).not.toBeNull()
    expect(document.querySelectorAll('.char[data-state="correct"]')).toHaveLength(correctBefore)
  })

  test('Esc 메뉴에서 이어 하기를 Enter로 고르면 이어 하고, 치는 중 Tab 다음 Enter는 다시 시작이 아니다', () => {
    render(<App testEntry={entry} />)
    type('a')
    key('Escape')
    key('Enter')
    expect(menu()).toBeNull()

    key('Tab')
    key('Enter')

    // 치는 중에는 Tab+Enter 다시 시작이 없고, Enter는 줄바꿈 입력이다.
    expect(document.querySelectorAll('.char[data-state="correct"]')).toHaveLength(2)
  })

  test('결과 화면의 Esc로 서랍이 열리고 닫으면 결과로 돌아온다', () => {
    render(<App testEntry={{ source: 'ab', language: 'c' }} />)
    type('ab')
    expect(result()).not.toBeNull()

    key('Escape')
    expect(drawer()).not.toBeNull()
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' })

    expect(drawer()).toBeNull()
    expect(result()).not.toBeNull()
  })
})

describe('서랍에서 언어를 바꾸고 글 없이 닫을 때의 초점', () => {
  const tab = (name: string) =>
    within(screen.getByRole('tablist', { name: '언어' })).getByRole('tab', { name })

  test('Esc 메뉴에서 연 서랍에서 언어 탭을 바꾸고 Esc로 닫으면 초점이 연습 입력으로 돌아온다', () => {
    render(<App random={() => 0} />)
    openMenu()
    openDrawerFromMenu()
    fireEvent.click(tab('영어'))

    fireEvent.keyDown(document.activeElement!, { key: 'Escape' })

    expect(drawer()).toBeNull()
    expect(document.activeElement).toBe(input())
  })

  test('결과 화면의 Esc로 연 서랍에서 언어 탭을 바꾸고 닫아도 초점이 연습 입력으로 돌아온다', () => {
    render(<App random={() => 0} />)
    type(builtinTexts[0]!.source)
    key('Escape')
    fireEvent.click(tab('영어'))

    fireEvent.keyDown(document.activeElement!, { key: 'Escape' })

    expect(drawer()).toBeNull()
    expect(document.activeElement).toBe(input())
  })

  test('글 목록 버튼으로 연 서랍에서 언어 탭을 바꾸고 닫으면 초점은 글 목록 버튼으로 돌아온다', () => {
    render(<App random={() => 0} />)
    const button = screen.getByRole('button', { name: '글 목록' })
    fireEvent.click(button)
    fireEvent.click(tab('영어'))

    fireEvent.keyDown(document.activeElement!, { key: 'Escape' })

    expect(drawer()).toBeNull()
    expect(document.activeElement).toBe(button)
  })
})

describe('Esc 메뉴의 골라진 항목을 보조 기술에 알린다', () => {
  const activeDescendant = () => {
    const id = input().getAttribute('aria-activedescendant')
    return id === null ? null : document.getElementById(id)?.textContent
  }

  test('메뉴가 열리면 연습 입력의 aria-activedescendant가 골라진 항목을 가리키고, ←→로 따라간다', () => {
    render(<App random={() => 0} />)
    expect(input().getAttribute('aria-activedescendant')).toBeNull()

    openMenu()
    expect(activeDescendant()).toBe('이어 하기')

    key('ArrowRight')
    expect(activeDescendant()).toBe('처음부터 다시')
    key('ArrowLeft')
    key('ArrowLeft')
    expect(activeDescendant()).toBe('그만두기')
  })

  test('aria-activedescendant가 가리키는 항목은 aria-controls로 묶인 메뉴 안에 있고, 메뉴가 닫히면 묶음도 사라진다', () => {
    render(<App random={() => 0} />)
    expect(input().getAttribute('aria-controls')).toBeNull()

    openMenu()

    const controlled = document.getElementById(input().getAttribute('aria-controls')!)
    expect(controlled).toBe(menu())
    expect(controlled!.contains(document.getElementById(input().getAttribute('aria-activedescendant')!))).toBe(true)

    key('Enter')
    expect(input().getAttribute('aria-controls')).toBeNull()
  })

  test('메뉴가 닫히면 aria-activedescendant도 사라진다', () => {
    render(<App random={() => 0} />)
    openMenu()

    key('Enter') // 이어 하기

    expect(menu()).toBeNull()
    expect(input().getAttribute('aria-activedescendant')).toBeNull()
  })
})
