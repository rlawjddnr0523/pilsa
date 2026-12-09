import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { App } from './App'
import type { Clock } from './clock'
import { Practice } from './Practice'

// 주 입력이 손가락인 화면(pointer: coarse)에서는 키 안내 대신 손가락 화면 버튼이 보인다.
// jsdom에는 matchMedia가 없으므로 pointer 종류를 흉내 낸다.

type Pointer = 'coarse' | 'fine'

/** pointer 종류를 흉내 낸다. 돌려주는 함수로 사용 중에 종류를 바꿀 수 있다. */
function stubPointer(initial: Pointer) {
  let pointer = initial
  const listeners = new Set<() => void>()
  vi.stubGlobal('matchMedia', (query: string) => ({
    get matches() {
      return query === '(pointer: coarse)' ? pointer === 'coarse' : false
    },
    media: query,
    addEventListener: (_type: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_type: string, listener: () => void) => listeners.delete(listener),
  }))
  return (next: Pointer) => {
    pointer = next
    act(() => listeners.forEach((listener) => listener()))
  }
}

beforeEach(() => {
  localStorage.clear()
  delete document.documentElement.dataset.theme
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const clock: Clock = { now: () => 0, every: () => () => {} }
const SOURCE = '죽는 날까지'

function setup(props: Partial<Parameters<typeof Practice>[0]> = {}) {
  render(<Practice source={SOURCE} clock={clock} {...props} />)
  const input = screen.getByLabelText<HTMLInputElement>('연습 입력')
  return {
    input,
    type: (text: string) =>
      fireEvent.input(input, { target: { value: text }, data: text, inputType: 'insertText' }),
  }
}

const statusBar = () => within(screen.getByRole('region', { name: '상태 막대' }))
const resultRegion = () => within(screen.getByRole('region', { name: '결과' }))
const menu = () => screen.queryByRole('group', { name: '일시정지 메뉴' })
const doneCount = () => document.querySelectorAll('.char[data-state="correct"]').length
const CODE_NOTICE = '코드 연습은 실제 키보드에서 하세요'

describe('터치 없는 화면(pointer: fine)', () => {
  beforeEach(() => stubPointer('fine'))

  test('치는 중에는 Esc 안내가 그대로 있고 버튼은 없다', () => {
    setup()

    expect(statusBar().getByText('Esc')).toBeDefined()
    expect(statusBar().queryByRole('button')).toBeNull()
  })

  test('결과 아래에는 키 안내가 그대로 있고 버튼은 없다', () => {
    const { type } = setup()
    type(SOURCE)

    expect(document.querySelector('.result-guide')).not.toBeNull()
    expect(resultRegion().queryByRole('button')).toBeNull()
  })

  test('Esc 메뉴 아래 안내가 그대로 있다', () => {
    const { input } = setup()
    fireEvent.keyDown(input, { key: 'Escape' })

    expect(document.querySelector('.pause-menu-guide')).not.toBeNull()
  })

  test('코드 글이어도 실제 키보드 안내는 없다', () => {
    setup({ language: 'c', source: 'int x;' })

    expect(screen.queryByText(CODE_NOTICE)).toBeNull()
  })

  test('글 목록 서랍 아래 키 안내가 그대로 있다', () => {
    render(<App random={() => 0} />)
    fireEvent.click(screen.getByRole('button', { name: '글 목록' }))

    expect(document.querySelector('.text-drawer-guide')).not.toBeNull()
  })
})

describe('matchMedia가 없는 환경', () => {
  test('터치 없는 화면처럼 키 안내를 보인다', () => {
    vi.unstubAllGlobals()
    setup()

    expect(statusBar().getByText('Esc')).toBeDefined()
    expect(statusBar().queryByRole('button')).toBeNull()
  })
})

describe('손가락 화면(pointer: coarse)', () => {
  beforeEach(() => stubPointer('coarse'))

  test('치는 중에는 Esc 안내 대신 일시정지와 처음부터 버튼이 상태 막대에 보인다', () => {
    setup()

    expect(statusBar().queryByText('Esc')).toBeNull()
    expect(statusBar().getByRole('button', { name: '일시정지' })).toBeDefined()
    expect(statusBar().getByRole('button', { name: '처음부터' })).toBeDefined()
  })

  test('일시정지 버튼은 Esc처럼 메뉴를 연다. 메뉴 아래 키 안내는 없다', () => {
    setup()

    fireEvent.click(screen.getByRole('button', { name: '일시정지' }))

    expect(menu()).not.toBeNull()
    expect(within(menu()!).getByRole('button', { name: '이어 하기' })).toHaveProperty(
      'ariaCurrent',
      'true',
    )
    expect(document.querySelector('.pause-menu-guide')).toBeNull()
  })

  test('포커스를 잃어 멈춘 판에서도 일시정지 버튼은 메뉴를 연다', () => {
    const { input } = setup()
    fireEvent.blur(input)
    expect(menu()).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: '일시정지' }))

    expect(menu()).not.toBeNull()
  })

  test('메뉴가 열려 있을 때 일시정지 버튼을 다시 눌러도 메뉴는 그대로다', () => {
    setup()
    fireEvent.click(screen.getByRole('button', { name: '일시정지' }))
    fireEvent.click(screen.getByRole('button', { name: '일시정지' }))

    expect(menu()).not.toBeNull()
  })

  test('처음부터 버튼은 친 글자를 지우고 판을 처음부터 시작한다', () => {
    const { type, input } = setup()
    type('죽')
    expect(doneCount()).toBe(1)

    fireEvent.click(screen.getByRole('button', { name: '처음부터' }))

    expect(doneCount()).toBe(0)
    expect(menu()).toBeNull()
    expect(document.activeElement).toBe(input)
  })

  test('결과에서는 키 안내 대신 다음 글과 처음부터 다시 버튼이 보이고 상태 막대의 버튼은 없다', () => {
    const { type } = setup()
    type(SOURCE)

    expect(document.querySelector('.result-guide')).toBeNull()
    expect(resultRegion().getByRole('button', { name: '다음 글' })).toBeDefined()
    expect(resultRegion().getByRole('button', { name: '처음부터 다시' })).toBeDefined()
    expect(statusBar().queryByRole('button')).toBeNull()
  })

  test('다음 글 버튼은 Enter처럼 다음 글을 요청한다', () => {
    const onNext = vi.fn()
    const { type } = setup({ onNext })
    type(SOURCE)

    fireEvent.click(screen.getByRole('button', { name: '다음 글' }))

    expect(onNext).toHaveBeenCalledTimes(1)
  })

  test('처음부터 다시 버튼은 같은 글을 처음부터 다시 시작하고 입력란에 초점을 준다', () => {
    const { type, input } = setup()
    type(SOURCE)

    fireEvent.click(screen.getByRole('button', { name: '처음부터 다시' }))

    expect(screen.queryByRole('region', { name: '결과' })).toBeNull()
    expect(doneCount()).toBe(0)
    expect(document.activeElement).toBe(input)
  })

  test('입력 없이 그만둔 결과 자리에도 두 버튼이 있다', () => {
    setup()
    fireEvent.click(screen.getByRole('button', { name: '일시정지' }))
    fireEvent.click(screen.getByRole('button', { name: '그만두기' }))

    expect(screen.getByText('친 글자가 없어 결과가 없습니다')).toBeDefined()
    expect(resultRegion().getByRole('button', { name: '다음 글' })).toBeDefined()
    expect(resultRegion().getByRole('button', { name: '처음부터 다시' })).toBeDefined()
  })

  test('글 목록 서랍이 덮고 있는 동안 버튼은 연습 글을 건드리지 않는다', () => {
    const { type } = setup({ covered: true })
    type('죽') // 덮여 있어 판 입력이 아니다

    const pause = screen.getByRole('button', { name: '일시정지' })
    const restart = screen.getByRole('button', { name: '처음부터' })
    fireEvent.click(pause)
    fireEvent.click(restart)

    expect(menu()).toBeNull()
    expect(pause).toHaveProperty('disabled', true)
    expect(restart).toHaveProperty('disabled', true)
  })

  test('서랍이 덮은 결과 화면에서도 버튼은 연습 글을 건드리지 않는다', () => {
    const onNext = vi.fn()
    const view = render(<Practice source={SOURCE} clock={clock} onNext={onNext} />)
    fireEvent.input(within(view.container).getByLabelText('연습 입력'), {
      target: { value: SOURCE },
      data: SOURCE,
      inputType: 'insertText',
    })
    view.rerender(<Practice source={SOURCE} clock={clock} onNext={onNext} covered />)

    fireEvent.click(screen.getByRole('button', { name: '다음 글' }))
    fireEvent.click(screen.getByRole('button', { name: '처음부터 다시' }))

    expect(onNext).not.toHaveBeenCalled()
    expect(screen.getByRole('region', { name: '결과' })).toBeDefined()
  })

  test('코드 글이면 글 틀 위에 실제 키보드 안내가 있다', () => {
    setup({ language: 'c', source: 'int x;' })

    const notice = screen.getByText(CODE_NOTICE)
    const sheet = document.querySelector('.sheet')!
    expect(notice.compareDocumentPosition(sheet) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  test('한국어와 영어 글에는 실제 키보드 안내가 없다', () => {
    setup()
    expect(screen.queryByText(CODE_NOTICE)).toBeNull()

    cleanup()
    setup({ language: 'en', source: 'hello' })
    expect(screen.queryByText(CODE_NOTICE)).toBeNull()
  })

  test('글 목록 서랍 아래 키 안내는 숨는다. 글은 그대로 고를 수 있다', () => {
    render(<App random={() => 0} />)
    fireEvent.click(screen.getByRole('button', { name: '글 목록' }))
    const drawer = screen.getByRole('dialog', { name: '글 목록' })

    expect(document.querySelector('.text-drawer-guide')).toBeNull()
    fireEvent.click(within(drawer).getByRole('tab', { name: '코드' }))
    expect(within(drawer).getByRole('radiogroup', { name: '코드 언어' })).toBeDefined()
  })

  test('코드 글을 열면 App에서도 안내가 보인다', () => {
    render(<App random={() => 0} />)
    expect(screen.queryByText(CODE_NOTICE)).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: '글 목록' }))
    fireEvent.click(screen.getByRole('tab', { name: '코드' }))

    expect(screen.getByText(CODE_NOTICE)).toBeDefined()
  })
})

test('사용 중에 입력 장치가 바뀌면 안내와 버튼이 따라 바뀐다', () => {
  const change = stubPointer('fine')
  setup()
  expect(statusBar().getByText('Esc')).toBeDefined()

  change('coarse')
  expect(statusBar().queryByText('Esc')).toBeNull()
  expect(statusBar().getByRole('button', { name: '일시정지' })).toBeDefined()

  change('fine')
  expect(statusBar().getByText('Esc')).toBeDefined()
})
