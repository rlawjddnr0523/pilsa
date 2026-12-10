import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { flushSync } from 'react-dom'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import type { AttemptResult } from './attempt'
import type { Clock } from './clock'
import { Practice } from './Practice'

/** 테스트가 시각을 정하는 시계. advance로 시간을 흘리면 주기 호출도 한 번 일어난다. */
function manualClock() {
  let now = 0
  const listeners = new Set<() => void>()
  const clock: Clock = {
    now: () => now,
    every: (_ms, fn) => {
      listeners.add(fn)
      return () => listeners.delete(fn)
    },
  }
  function advance(ms: number) {
    now += ms
    act(() => listeners.forEach((fn) => fn()))
  }
  return { clock, advance }
}

afterEach(cleanup)

const SOURCE = '죽는 날까지'

function setup() {
  const { clock, advance } = manualClock()
  render(<Practice source={SOURCE} clock={clock} />)
  const input = screen.getByLabelText<HTMLInputElement>('연습 입력')
  /** 조합 없이 글자를 확정해 넣는다. */
  function type(text: string) {
    fireEvent.input(input, { target: { value: text }, data: text, inputType: 'insertText' })
  }
  return { input, type, advance }
}

const metric = (name: string) => {
  const metrics = screen.getByRole('region', { name: '상태 막대' })
  const terms = within(metrics).getAllByRole('term')
  const index = terms.findIndex((term) => term.textContent === name)
  return within(metrics).getAllByRole('definition')[index]!.textContent
}

const guide = () => screen.queryByText('클릭하거나 아무 키나 눌러 계속')
const menu = () => screen.queryByRole('group', { name: '일시정지 메뉴' })

test('페이지를 열면 숨긴 입력란에 포커스된다', () => {
  const { input } = setup()

  expect(document.activeElement).toBe(input)
})

test('치는 동안 누적 평균 타수, 정확도, 경과 시간을 보여 준다', () => {
  const { type, advance } = setup()

  type('죽') // ㅈㅜㄱ 3타
  advance(1_000)
  type('은') // 오타
  advance(2_000)

  expect(metric('타수')).toBe('60') // 3타 ÷ 3초(0.05분)
  expect(metric('정확도')).toBe('50%')
  expect(metric('시간')).toBe('0:03')
})

test('상태 막대에 타수, 정확도, 시간과 Esc 일시정지 안내가 있다', () => {
  setup()

  const statusBar = within(screen.getByRole('region', { name: '상태 막대' }))
  expect(statusBar.getAllByRole('term').map((term) => term.textContent)).toEqual([
    '타수',
    '정확도',
    '시간',
  ])
  expect(statusBar.getByText('Esc')).toBeDefined()
  expect(statusBar.getByText('일시정지')).toBeDefined()
})

test('첫 입력 전에는 시간이 흐르지 않는다', () => {
  const { advance } = setup()

  advance(10_000)

  expect(metric('시간')).toBe('0:00')
  expect(guide()).toBeNull()
})

test('5초 동안 입력이 없으면 일시정지되고, 그 5초는 시간에서 빠진다', () => {
  const { type, advance } = setup()

  type('죽')
  advance(2_000)
  type('는')
  advance(5_000)

  expect(guide()).not.toBeNull()
  expect(document.querySelector('.source')!.closest('[data-paused]')).not.toBeNull()
  expect(metric('시간')).toBe('0:02')
  expect(menu()).toBeNull()
})

test('일시정지 중에 아무 키나 누르면 이어 한다', () => {
  const { input, type, advance } = setup()
  type('죽')
  advance(6_000)

  fireEvent.keyDown(input, { key: 'ㄴ' })
  type('는')
  advance(1_000)

  expect(guide()).toBeNull()
  expect(metric('시간')).toBe('0:01')
})

test('Esc를 누르면 일시정지하고 메뉴를 연다', () => {
  const { input, type, advance } = setup()
  type('죽')
  advance(1_000)

  fireEvent.keyDown(input, { key: 'Escape' })
  advance(30_000)

  expect(guide()).not.toBeNull()
  const buttons = within(menu()!).getAllByRole('button')
  expect(buttons.map((button) => button.textContent)).toEqual(['이어 하기', '처음부터 다시', '그만두기'])
  expect(metric('시간')).toBe('0:01')
})

test('메뉴의 이어 하기는 메뉴를 닫고 입력란에 포커스를 돌려 이어 한다', () => {
  const { input, type, advance } = setup()
  type('죽')
  fireEvent.keyDown(input, { key: 'Escape' })
  fireEvent.blur(input) // 메뉴 단추를 누르면 입력란이 포커스를 잃는다

  fireEvent.click(screen.getByRole('button', { name: '이어 하기' }))
  advance(2_000)

  expect(menu()).toBeNull()
  expect(guide()).toBeNull()
  expect(document.activeElement).toBe(input)
  expect(metric('시간')).toBe('0:02')
})

test('메뉴의 처음부터 다시는 같은 글을 새 판으로 시작한다', () => {
  const { input, type, advance } = setup()
  type('죽')
  advance(3_000)
  fireEvent.keyDown(input, { key: 'Escape' })

  fireEvent.click(screen.getByRole('button', { name: '처음부터 다시' }))

  expect(menu()).toBeNull()
  expect(document.querySelectorAll('.char[data-state="pending"]')).toHaveLength(
    Array.from(SOURCE).length,
  )
  expect(metric('시간')).toBe('0:00')
  expect(document.activeElement).toBe(input)
})

test('메뉴의 그만두기는 거기까지 친 결과를 보여 준다', () => {
  const { input, type, advance } = setup()
  type('죽')
  advance(3_000)
  fireEvent.keyDown(input, { key: 'Escape' })

  fireEvent.click(screen.getByRole('button', { name: '그만두기' }))

  expect(menu()).toBeNull()
  expect(guide()).toBeNull()
  expect(screen.getByRole('dialog', { name: '결과' })).toBeDefined()
})

test('포커스를 잃으면 일시정지되고, 클릭하면 포커스가 돌아오며 이어 한다', () => {
  const { input, type, advance } = setup()
  type('죽')
  advance(1_000)

  fireEvent.blur(input)
  advance(20_000)
  expect(guide()).not.toBeNull()
  expect(menu()).toBeNull()

  fireEvent.click(document.body)
  advance(1_000)

  expect(guide()).toBeNull()
  expect(document.activeElement).toBe(input)
  expect(metric('시간')).toBe('0:02')
})

test('다른 입력란을 누르거나 그 안에서 키를 눌러도 포커스를 빼앗지 않는다', () => {
  const { input, type } = setup()
  type('죽')
  const other = document.createElement('textarea')
  document.body.append(other)
  other.focus()
  fireEvent.blur(input)

  fireEvent.click(other)
  fireEvent.keyDown(other, { key: 'a' })
  fireEvent.keyDown(other, { key: 'Escape' })

  expect(document.activeElement).toBe(other)
  expect(guide()).not.toBeNull()
  expect(menu()).toBeNull()
  other.remove()
})

test('포커스를 잃은 뒤 아무 키나 누르면 포커스가 돌아오며 이어 한다', () => {
  const { input, type } = setup()
  type('죽')
  fireEvent.blur(input)
  input.blur()

  fireEvent.keyDown(document.body, { key: 'a' })

  expect(guide()).toBeNull()
  expect(document.activeElement).toBe(input)
})

const mismatchGuide = () => screen.queryByText('한/영 전환을 확인하세요')

test('첫 입력이 한/영 불일치면 안내를 띄우고, 입력을 무시하며 타이머도 시작하지 않는다', () => {
  const { type, advance } = setup()

  type('w')
  advance(3_000)

  expect(mismatchGuide()).not.toBeNull()
  expect(metric('시간')).toBe('0:00')
  expect(metric('정확도')).toBe('0%')

  type('죽')

  expect(mismatchGuide()).toBeNull()
})

test('글 중간 한/영 불일치는 오타로 세고 안내를 띄운다', () => {
  const { type } = setup()

  type('죽')
  type('s')

  expect(mismatchGuide()).not.toBeNull()
  expect(metric('정확도')).toBe('50%')
})

const resultRegion = () => screen.queryByRole('dialog', { name: '결과' })

/** 결과 화면에서 이름이 name인 값 */
const resultValue = (name: string) => {
  const region = resultRegion()!
  const terms = within(region).getAllByRole('term')
  const index = terms.findIndex((term) => term.textContent === name)
  return within(region).getAllByRole('definition')[index]!.textContent
}

const countByState = (state: string) =>
  document.querySelectorAll(`.char[data-state="${state}"]`).length

test('끝까지 치면 결과 화면에 타수, 정확도, 고친 오타 수, 실제로 친 시간이 보인다', () => {
  const { input, type, advance } = setup()

  type('줔')
  fireEvent.keyDown(input, { key: 'Backspace' })
  type('죽는 날까')
  advance(2_000)
  type('지')

  expect(resultValue('타수')).toBe('420') // 죽는 날까지 = 14타를 2초(1/30분) 동안 쳤다
  expect(resultValue('정확도')).toBe('100%')
  expect(resultValue('고친 오타')).toBe('1')
  expect(resultValue('시간')).toBe('0:02')
  expect(screen.queryByText('부분 결과')).toBeNull()
})

test('한국어 결과 화면에는 WPM이 없다', () => {
  const { type, advance } = setup()

  type('죽는 날까')
  advance(2_000)
  type('지')

  expect(within(resultRegion()!).queryByText(/WPM/)).toBeNull()
})

test('한국어 결과 화면의 타수도 크게 보인다', () => {
  const { type, advance } = setup()

  type('죽는 날까')
  advance(2_000)
  type('지')

  expect(resultRegion()!.querySelector('.keystrokes')!.textContent).toBe('420')
})

test('그만두면 부분 결과임을 표시한다', () => {
  const { input, type } = setup()
  type('죽')
  fireEvent.keyDown(input, { key: 'Escape' })

  fireEvent.click(screen.getByRole('button', { name: '그만두기' }))

  expect(within(resultRegion()!).getByText('부분 결과')).toBeDefined()
})

test('판이 끝나면 결과를 한 번 알린다', () => {
  const { clock } = manualClock()
  const ended: AttemptResult[] = []
  render(
    <Practice
      source="가"
      textId="seosi"
      language="ko"
      clock={clock}
      onEnd={(result) => ended.push(result)}
    />,
  )
  const input = screen.getByLabelText<HTMLInputElement>('연습 입력')

  fireEvent.input(input, { target: { value: '가' }, data: '가', inputType: 'insertText' })

  expect(ended).toHaveLength(1)
  expect(ended[0]).toMatchObject({ textId: 'seosi', language: 'ko', completed: true, accuracy: 1 })
})

test('Tab만 누르면 아무 일도 일어나지 않고, 이어서 Enter를 누르면 처음부터 다시 한다', () => {
  const { input, type, advance } = setup()
  type('죽')
  advance(1_000)

  const notPrevented = fireEvent.keyDown(input, { key: 'Tab' })

  expect(notPrevented).toBe(false) // 포커스가 옮겨 가지 않도록 기본 동작을 막는다
  expect(countByState('correct')).toBe(1)
  expect(metric('시간')).toBe('0:01')

  fireEvent.keyDown(input, { key: 'Enter' })

  expect(countByState('pending')).toBe(Array.from(SOURCE).length)
  expect(metric('시간')).toBe('0:00')
})

test('Tab과 Enter 사이에 다른 키를 누르면 처음부터 다시 하지 않는다', () => {
  const { input, type } = setup()
  type('죽')

  fireEvent.keyDown(input, { key: 'Tab' })
  fireEvent.keyDown(input, { key: 'a' })
  fireEvent.keyDown(input, { key: 'Enter' })

  expect(countByState('correct')).toBe(1)
})

test('결과 화면에서 Tab 다음 Enter는 같은 글을 처음부터 다시 한다', () => {
  const { input, type } = setup()
  type(SOURCE)

  fireEvent.keyDown(input, { key: 'Tab' })
  fireEvent.keyDown(input, { key: 'Enter' })

  expect(resultRegion()).toBeNull()
  expect(countByState('pending')).toBe(Array.from(SOURCE).length)
})

test('결과 화면의 Enter는 다음 글을 요청한다', () => {
  const { clock } = manualClock()
  let next = 0
  render(<Practice source="가" clock={clock} onNext={() => next++} />)
  const input = screen.getByLabelText<HTMLInputElement>('연습 입력')

  fireEvent.keyDown(input, { key: 'Enter' })
  expect(next).toBe(0) // 치는 동안의 Enter는 다음 글이 아니다

  fireEvent.input(input, { target: { value: '가' }, data: '가', inputType: 'insertText' })
  fireEvent.keyDown(input, { key: 'Enter' })

  expect(next).toBe(1)
})

test('Cmd, Ctrl, Alt와 함께 누른 Esc와 Enter는 단축키가 아니다', () => {
  const { clock } = manualClock()
  let next = 0
  render(<Practice source={SOURCE} clock={clock} onNext={() => next++} />)
  const input = screen.getByLabelText<HTMLInputElement>('연습 입력')
  const type = (text: string) =>
    fireEvent.input(input, { target: { value: text }, data: text, inputType: 'insertText' })
  type('죽')

  fireEvent.keyDown(input, { key: 'Escape', metaKey: true })
  expect(menu()).toBeNull()

  fireEvent.keyDown(input, { key: 'Tab' })
  fireEvent.keyDown(input, { key: 'Enter', ctrlKey: true })
  expect(countByState('correct')).toBe(1)

  type('는 날까지')
  fireEvent.keyDown(input, { key: 'Enter', altKey: true })
  expect(next).toBe(0)
})

/** 입력기로 text를 조합하는 중인 상태를 만든다. */
function compose(input: HTMLInputElement, text: string) {
  fireEvent.compositionStart(input, { data: '' })
  fireEvent.compositionUpdate(input, { data: text })
}

test('조합 중에 Esc로 메뉴를 연 뒤 조합 중 글자가 확정되면, 글자는 판정하고 메뉴는 그대로 둔다', () => {
  const { input, type, advance } = setup()
  type('죽')
  advance(1_000)
  compose(input, '느')

  fireEvent.keyDown(input, { key: 'Escape', isComposing: true })
  fireEvent.compositionEnd(input, { data: '느' }) // 메뉴 단추를 누르면 입력란이 포커스를 잃으며 확정된다
  advance(10_000)

  expect(menu()).not.toBeNull()
  expect(countByState('incorrect')).toBe(1)
  expect(metric('시간')).toBe('0:01')
})

test('조합 중에 누른 Tab과 Enter는 처음부터 다시 하지 않고, 확정된 글자는 같은 판에 들어간다', () => {
  const { input, type } = setup()
  type('죽')
  compose(input, '는')

  fireEvent.keyDown(input, { key: 'Tab', isComposing: true })
  fireEvent.keyDown(input, { key: 'Enter', isComposing: true })
  fireEvent.compositionEnd(input, { data: '는' })

  expect(countByState('correct')).toBe(2)
})

test('마지막 글자를 Enter로 확정해도 결과 화면을 건너뛰지 않는다 (Safari 순서)', () => {
  const { clock } = manualClock()
  let next = 0
  render(<Practice source="가" clock={clock} onNext={() => next++} />)
  const input = screen.getByLabelText<HTMLInputElement>('연습 입력')
  compose(input, '가')

  // Safari는 compositionend 뒤에 확정한 Enter의 keydown을 keyCode 229로 보낸다.
  fireEvent.compositionEnd(input, { data: '가' })
  fireEvent.keyDown(input, { key: 'Enter', keyCode: 229 })

  expect(resultRegion()).not.toBeNull()
  expect(next).toBe(0)
})

test('입력 없이 그만둔 판은 결과를 알리지 않는다', () => {
  const { clock } = manualClock()
  const ended: AttemptResult[] = []
  render(<Practice source={SOURCE} clock={clock} onEnd={(result) => ended.push(result)} />)
  const input = screen.getByLabelText<HTMLInputElement>('연습 입력')

  fireEvent.keyDown(input, { key: 'Escape' })
  fireEvent.click(screen.getByRole('button', { name: '그만두기' }))

  expect(ended).toEqual([])
})

/** 입력 없이 그만둔 화면을 만든다. */
function quitWithoutInput(onNext?: () => void) {
  const { clock } = manualClock()
  render(<Practice source={SOURCE} clock={clock} onNext={onNext} />)
  const input = screen.getByLabelText<HTMLInputElement>('연습 입력')
  fireEvent.keyDown(input, { key: 'Escape' })
  fireEvent.click(screen.getByRole('button', { name: '그만두기' }))
  return input
}

test('입력 없이 그만두면 결과 대신 친 글자가 없다는 안내만 보여 준다', () => {
  quitWithoutInput()

  const region = within(resultRegion()!)
  expect(region.getByText('친 글자가 없어 결과가 없습니다')).toBeDefined()
  expect(region.queryByText('부분 결과')).toBeNull()
  expect(region.queryAllByRole('term')).toEqual([])
})

test('입력 없이 그만둔 화면의 Enter는 다음 글을 요청한다', () => {
  let next = 0
  const input = quitWithoutInput(() => next++)

  fireEvent.keyDown(input, { key: 'Enter' })

  expect(next).toBe(1)
})

test('입력 없이 그만둔 화면에서 Tab 다음 Enter는 처음부터 다시 한다', () => {
  const input = quitWithoutInput()

  fireEvent.keyDown(input, { key: 'Tab' })
  fireEvent.keyDown(input, { key: 'Enter' })

  expect(resultRegion()).toBeNull()
  expect(countByState('pending')).toBe(Array.from(SOURCE).length)
})

test('결과 화면에는 한/영 불일치 안내가 남지 않는다', () => {
  const { input, type } = setup()
  type('죽')
  type('s')
  expect(mismatchGuide()).not.toBeNull()

  fireEvent.keyDown(input, { key: 'Escape' })
  fireEvent.click(screen.getByRole('button', { name: '그만두기' }))

  expect(resultRegion()).not.toBeNull()
  expect(mismatchGuide()).toBeNull()
})

describe('영어 글', () => {
  const EN_SOURCE = 'Hi, ok.'

  function setupEnglish() {
    const { clock, advance } = manualClock()
    render(<Practice source={EN_SOURCE} language="en" clock={clock} />)
    const input = screen.getByLabelText<HTMLInputElement>('연습 입력')
    /** 입력기가 영문 상태일 때처럼 조합 없이 글자를 하나씩 확정해 넣는다. */
    function type(text: string) {
      for (const char of text) {
        fireEvent.input(input, { target: { value: char }, data: char, inputType: 'insertText' })
      }
    }
    return { input, type, advance }
  }

  const chars = () => Array.from(document.querySelectorAll<HTMLElement>('.source .char'))

  const capsLockGuide = () => screen.queryByText('Caps Lock이 켜져 있습니다')

  /** 키를 눌러 조합 없이 글자 하나를 넣는다. 키 이벤트가 Caps Lock 상태를 알린다. */
  function typeKey(input: HTMLInputElement, char: string, capsLock: boolean) {
    fireEvent.keyDown(input, { key: char, modifierCapsLock: capsLock })
    fireEvent.input(input, { target: { value: char }, data: char, inputType: 'insertText' })
  }

  test('Caps Lock이 켜진 채 치면 안내가 뜨고 입력은 평소처럼 판정되며, 끄고 치면 사라진다', () => {
    const { input } = setupEnglish()

    typeKey(input, 'H', true)
    typeKey(input, 'I', true)

    expect(capsLockGuide()).not.toBeNull()
    expect(chars().map((char) => char.dataset.state).slice(0, 3)).toEqual([
      'correct',
      'incorrect',
      'pending',
    ])

    typeKey(input, ',', false)

    expect(capsLockGuide()).toBeNull()
  })

  test('첫 입력이 한글이면 한/영 안내가 뜨고 입력은 무시되며 타이머도 시작하지 않는다', () => {
    const { type, advance } = setupEnglish()

    type('ㅗ')
    advance(3_000)

    expect(mismatchGuide()).not.toBeNull()
    expect(chars()[0]!.dataset.state).toBe('pending')
    expect(metric('시간')).toBe('0:00')
  })

  test('확정된 글자마다 원문 글자가 맞음/틀림으로 바뀌고 커서가 넘어간다', () => {
    const { type } = setupEnglish()

    type('Hi')

    expect(chars().map((char) => char.dataset.state)).toEqual([
      'correct',
      'correct',
      'pending',
      'pending',
      'pending',
      'pending',
      'pending',
    ])
    expect(chars()[2]!.dataset.cursor).toBe('')
  })

  test('대문자 자리에 소문자를 치면 오타이고, 틀린 글자 위에 친 글자가 작게 보인다', () => {
    const { type } = setupEnglish()

    type('h')

    const [first] = chars()
    expect(first!.dataset.state).toBe('incorrect')
    expect(first!.querySelector('.typed')!.textContent).toBe('h')
    expect(first!.firstChild!.textContent).toBe('H') // 원문 글자는 그대로 보인다
  })

  test('끝까지 치면 결과 화면에 타수와 정확도가 보인다', () => {
    const { type } = setupEnglish()

    type(EN_SOURCE)

    const result = within(resultRegion()!)
    const terms = result.getAllByRole('term').map((term) => term.textContent)
    expect(terms).toContain('타수')
    expect(terms).toContain('정확도')
    expect(result.getAllByRole('definition')[terms.indexOf('정확도')]!.textContent).toBe('100%')
  })

  test('결과 화면에 분당 타수와 함께 WPM이 덧붙어 보인다', () => {
    const { type, advance } = setupEnglish()

    type('Hi, ok')
    advance(3_000)
    type('!') // 마지막 '.' 자리의 오타

    // 맞게 친 6글자, 3초(0.05분): 타수 6 ÷ 0.05 = 120, WPM 6 ÷ 5 ÷ 0.05 = 24
    expect(resultRegion()!.querySelector('.keystrokes')!.textContent).toBe('120')
    expect(resultRegion()!.querySelector('.wpm')!.textContent).toBe('24 WPM')
    expect(resultValue('타수')).toBe('120 24 WPM')
    expect(resultValue('정확도')).toBe('85.7%')
    expect(resultValue('고친 오타')).toBe('0')
    expect(resultValue('시간')).toBe('0:03')
  })

  test('치는 동안의 상태 막대에는 WPM이 없다', () => {
    const { type, advance } = setupEnglish()

    type('H')
    advance(1_000)

    expect(metric('타수')).toBe('60')
  })

  test('그만둔 판의 부분 결과도 타수, WPM, 정확도, 고친 오타, 시간을 보여 준다', () => {
    const { input, type, advance } = setupEnglish()

    type('h')
    fireEvent.keyDown(input, { key: 'Backspace' })
    type('Hi')
    advance(2_000)
    fireEvent.keyDown(input, { key: 'Escape' })
    fireEvent.click(screen.getByRole('button', { name: '그만두기' }))

    expect(within(resultRegion()!).getByText('부분 결과')).toBeDefined()
    expect(resultValue('타수')).toBe('60 12 WPM') // 2글자를 2초 동안 맞게 쳤다
    expect(resultValue('정확도')).toBe('100%')
    expect(resultValue('고친 오타')).toBe('1')
    expect(resultValue('시간')).toBe('0:02')
  })

  test('자주 틀린 글자는 목표 글자별 상위 5개이고, 대소문자를 나누며 공백은 이름으로 보인다', () => {
    const { clock } = manualClock()
    const pair = (expectedJamo: string) => ({ expectedJamo, typedJamo: 'x' })
    render(
      <Practice
        source="a"
        language="en"
        clock={clock}
        sessionTypoPairs={[...'AAAAA    aaa,,.b'].map(pair)}
      />,
    )
    const input = screen.getByLabelText<HTMLInputElement>('연습 입력')

    fireEvent.input(input, { target: { value: 'a' }, data: 'a', inputType: 'insertText' })

    const list = within(resultRegion()!).getByRole('region', { name: '자주 틀린 글자' })
    expect(
      within(list)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['A 5번', '공백 4번', 'a 3번', ', 2번', '. 1번'])
  })

  test('입력 없이 그만두면 결과가 없다는 안내만 보이고, 단축키는 같다', () => {
    const { input } = setupEnglish()
    fireEvent.keyDown(input, { key: 'Escape' })
    fireEvent.click(screen.getByRole('button', { name: '그만두기' }))

    const region = within(resultRegion()!)
    expect(region.getByText('친 글자가 없어 결과가 없습니다')).toBeDefined()
    expect(region.queryAllByRole('term')).toEqual([])
    expect(region.queryByText(/WPM/)).toBeNull()

    fireEvent.keyDown(input, { key: 'Tab' })
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(resultRegion()).toBeNull()
  })

  test('타이머와 5초 무입력 일시정지가 한국어와 같게 동작한다', () => {
    const { type, advance } = setupEnglish()

    advance(10_000)
    expect(metric('시간')).toBe('0:00') // 첫 입력 전에는 흐르지 않는다

    type('H')
    advance(2_000)
    type('i')
    advance(5_000)

    expect(guide()).not.toBeNull()
    expect(metric('시간')).toBe('0:02')
  })

  test('Esc 메뉴의 처음부터 다시와 그만두기가 한국어와 같게 동작한다', () => {
    const { input, type } = setupEnglish()
    type('Hi')

    fireEvent.keyDown(input, { key: 'Escape' })
    expect(menu()).not.toBeNull()
    fireEvent.click(screen.getByRole('button', { name: '처음부터 다시' }))
    expect(countByState('pending')).toBe(EN_SOURCE.length)

    type('H')
    fireEvent.keyDown(input, { key: 'Escape' })
    fireEvent.click(screen.getByRole('button', { name: '그만두기' }))
    expect(resultRegion()).not.toBeNull()
    expect(screen.getByText('부분 결과')).toBeDefined()
  })

  test('Option+Backspace는 직전 단어를 지우고, 커서 앞이 공백이면 공백과 앞 단어를 함께 지운다', () => {
    const { input, type } = setupEnglish()
    type('Hi, o')

    fireEvent.keyDown(input, { key: 'Backspace', altKey: true }) // 'o'를 지운다
    expect(countByState('pending')).toBe(EN_SOURCE.length - 4)
    fireEvent.keyDown(input, { key: 'Backspace', altKey: true }) // 'Hi, '를 지운다

    expect(countByState('pending')).toBe(EN_SOURCE.length)
  })
})

describe('코드 글', () => {
  const CODE = 'a {\n    b;\n}'

  function setupCode(source = CODE) {
    const { clock, advance } = manualClock()
    const nexts: number[] = []
    const ended: AttemptResult[] = []
    render(
      <Practice
        source={source}
        language="c"
        clock={clock}
        onNext={() => nexts.push(1)}
        onEnd={(result) => ended.push(result)}
      />,
    )
    const input = screen.getByLabelText<HTMLInputElement>('연습 입력')
    /** 글자는 조합 없이 확정해 넣고, 줄바꿈은 Enter 키로 친다. */
    function type(text: string) {
      for (const char of text) {
        if (char === '\n') fireEvent.keyDown(input, { key: 'Enter' })
        else fireEvent.input(input, { target: { value: char }, data: char, inputType: 'insertText' })
      }
    }
    return { input, type, advance, nexts, ended }
  }

  const charAt = (i: number) => document.querySelectorAll('.char')[i]!
  const cursorIndex = () =>
    Array.from(document.querySelectorAll('.char')).findIndex((el) => el.hasAttribute('data-cursor'))

  test('줄 끝에서 Enter를 치면 맞음으로 보이고 커서가 다음 줄의 첫 글자로 간다', () => {
    const { type } = setupCode()

    type('a {\n')

    expect(charAt(3).getAttribute('data-state')).toBe('correct')
    expect(cursorIndex()).toBe(8) // 들여쓰기 네 칸을 건너뛴 'b'
  })

  test('Enter 자리에 다른 글자를 치면 Enter 자리에 친 글자가 보이고, 글자 자리의 Enter는 Enter 표시로 보인다', () => {
    const { type } = setupCode()

    type('a {x\n')

    expect(charAt(3).getAttribute('data-state')).toBe('incorrect')
    expect(charAt(3).textContent).toBe('↵x')
    expect(charAt(8).getAttribute('data-state')).toBe('incorrect')
    expect(charAt(8).textContent).toBe('b↵')
  })

  test('키보드로 끝까지 치면 결과가 보이고, Enter도 친 글자로 센다', () => {
    const { type, advance, ended } = setupCode()

    type('a {\nb;\n')
    advance(3_000)
    type('}')

    expect(resultValue('정확도')).toBe('100%')
    expect(resultValue('타수')).toBe('160') // Enter 두 번을 포함한 8타를 3초 동안 쳤다
    expect(ended).toHaveLength(1)
    expect(ended[0]).toMatchObject({ language: 'c', completed: true })
  })

  test('여는 기호를 맞게 치면 짝 자리가 자동 입력 기호로 보이고, 건너뛰면 건너뛴 상태로 보인다', () => {
    const { type } = setupCode('f(x);\n}')

    type('f(')

    expect(charAt(3).hasAttribute('data-auto-closer')).toBe(true)
    expect(charAt(3).getAttribute('data-state')).toBe('pending')
    expect(document.querySelectorAll('[data-auto-closer]')).toHaveLength(1)

    type('x;')

    expect(charAt(3).getAttribute('data-state')).toBe('skipped')
    expect(cursorIndex()).toBe(5)
  })

  test('남은 자리가 자동 입력 기호뿐이면 Enter로 판을 끝내고, 그 Enter는 다음 글로 넘어가지 않는다', () => {
    const { input, type, nexts, ended } = setupCode('a {\n    b;\n}')
    input.addEventListener('keydown', () => flushSync(() => {}))

    type('a {\nb;\n')
    expect(resultRegion()).toBeNull()

    type('\n')

    expect(resultRegion()).not.toBeNull()
    expect(resultValue('정확도')).toBe('100%')
    expect(ended[0]).toMatchObject({ completed: true })
    expect(nexts).toHaveLength(0)
  })

  test('마지막 자리를 Enter로 틀려 끝낸 그 Enter는 다음 글로 넘어가지 않는다', () => {
    const { input, type, nexts } = setupCode('ab')
    // 실제 브라우저는 입력란의 처리기와 문서의 처리기 사이에 화면을 갱신한다.
    input.addEventListener('keydown', () => flushSync(() => {}))

    type('a\n')

    expect(resultRegion()).not.toBeNull()
    expect(nexts).toHaveLength(0)

    fireEvent.keyDown(input, { key: 'Enter' })

    expect(nexts).toHaveLength(1)
  })

  test('마지막 줄을 치며 눌린 채 반복되는 Enter는 결과 화면에서 다음 글로 넘어가지 않는다', () => {
    const { input, type, nexts } = setupCode('ab')
    type('a\n')

    fireEvent.keyDown(input, { key: 'Enter', repeat: true })

    expect(nexts).toHaveLength(0)
  })

  /** Tab 다음 Enter를 누른 채 있다. 첫 keydown 뒤로 반복 keydown이 온다. */
  function holdTabEnter(input: HTMLInputElement) {
    fireEvent.keyDown(input, { key: 'Tab' })
    fireEvent.keyDown(input, { key: 'Enter' })
    fireEvent.keyDown(input, { key: 'Enter', repeat: true })
  }

  test('결과 화면에서 Tab 다음 Enter를 누른 채 있어도, 다시 시작한 판에 반복 Enter가 들어가지 않는다', () => {
    const { input, type } = setupCode('ab')
    type('ab')

    holdTabEnter(input)

    expect(resultRegion()).toBeNull()
    expect(countByState('pending')).toBe(2)
    expect(cursorIndex()).toBe(0)
  })

  test('Esc 메뉴에서 Tab 다음 Enter를 누른 채 있어도, 다시 시작한 판에 반복 Enter가 들어가지 않는다', () => {
    const { input, type } = setupCode('ab')
    type('a')
    fireEvent.keyDown(input, { key: 'Escape' })

    holdTabEnter(input)

    expect(menu()).toBeNull()
    expect(countByState('pending')).toBe(2)
    expect(cursorIndex()).toBe(0)
  })

  test('치는 중에 Enter를 누른 채 있어도 한 번만 들어가고, 남은 자동 입력 기호를 지나 판을 끝내지 않는다', () => {
    // f0 (1 ↵2 )3
    const { input, type } = setupCode('f(\n)')
    type('f(')

    type('\n')
    fireEvent.keyDown(input, { key: 'Enter', repeat: true })

    expect(charAt(2).getAttribute('data-state')).toBe('correct')
    expect(cursorIndex()).toBe(3)
    expect(resultRegion()).toBeNull()
  })

  test('무입력으로 멈춘 뒤 Enter를 치면 이어 하고, 그 Enter는 판 입력이다', () => {
    const { type, advance } = setupCode()
    type('a {')
    advance(6_000)
    expect(guide()).not.toBeNull()

    type('\n')
    advance(1_000)

    expect(guide()).toBeNull()
    expect(charAt(3).getAttribute('data-state')).toBe('correct')
    expect(metric('시간')).toBe('0:01')
  })

  test('Esc 메뉴가 열리고, 처음부터 다시와 그만두기가 동작한다', () => {
    const { input, type } = setupCode()
    type('a {\n')

    fireEvent.keyDown(input, { key: 'Escape' })
    fireEvent.click(screen.getByRole('button', { name: '처음부터 다시' }))

    expect(countByState('correct')).toBe(0)
    expect(cursorIndex()).toBe(0)

    type('a')
    fireEvent.keyDown(input, { key: 'Escape' })
    fireEvent.click(screen.getByRole('button', { name: '그만두기' }))

    expect(within(resultRegion()!).getByText('부분 결과')).toBeDefined()
  })

  /** 'l1;'부터 'l<count>;'까지의 원문 */
  const numbered = (count: number) =>
    Array.from({ length: count }, (_, i) => `l${i + 1};`).join('\n')
  const shownLines = () => Array.from(document.querySelectorAll('.line'))
  const shownNumbers = () => shownLines().map((el) => Number(el.getAttribute('data-line-number')))
  const range = (first: number, last: number) =>
    Array.from({ length: last - first + 1 }, (_, i) => first + i)

  test('긴 코드 글은 15줄을 보이고, 커서가 8번째 줄을 지나면 한 줄씩 올라간다', () => {
    const { type } = setupCode(numbered(20))

    expect(shownNumbers()).toEqual(range(1, 15))

    for (let line = 1; line <= 7; line++) type(`l${line};\n`) // 커서가 8번째 줄에 닿는다
    expect(shownNumbers()).toEqual(range(1, 15))

    type('l8;\n')
    expect(shownNumbers()).toEqual(range(2, 16))
    expect(shownLines()[0]!.textContent).toBe('l2;↵')
  })

  const syntaxAt = (i: number) => charAt(i).getAttribute('data-syntax')

  test('코드 글의 글자에는 문법 색 종류가 붙고, 치거나 건너뛰어도 그대로다', () => {
    // r0 e1 t2 u3 r4 n5 ␠6 f7 (8 19 )10 ;11
    const { type } = setupCode('return f(1);')

    expect([syntaxAt(0), syntaxAt(6), syntaxAt(7), syntaxAt(9)]).toEqual([
      'keyword',
      null,
      'function',
      'number',
    ])

    type('xeturn f(1;') // 'r'을 틀리고 ')'를 건너뛴다

    expect(charAt(0).getAttribute('data-state')).toBe('incorrect')
    expect(charAt(10).getAttribute('data-state')).toBe('skipped')
    expect([syntaxAt(0), syntaxAt(9), syntaxAt(10)]).toEqual(['keyword', 'number', null])
  })

  test('스크롤한 뒤에도 문법 색은 원문 위치를 따른다', () => {
    const { type } = setupCode(`${numbered(20)}\nreturn;`)

    type(`${numbered(20)}\n`)

    const last = Array.from(document.querySelectorAll('.line')).at(-1)!
    const kinds = Array.from(last.querySelectorAll('.char'), (el) => el.getAttribute('data-syntax'))
    expect(kinds).toEqual([...Array<string>(6).fill('keyword'), null])
  })

  test('한국어와 영어 글에는 문법 색이 없다', () => {
    for (const language of ['ko', 'en'] as const) {
      render(<Practice source="return 1;" language={language} />)

      expect(document.querySelectorAll('[data-syntax]')).toHaveLength(0)
      cleanup()
    }
  })

  test('긴 코드 글을 끝까지 치면 마지막 15줄이 보인다', () => {
    const { type } = setupCode(numbered(20))

    type(numbered(20))

    expect(resultRegion()).not.toBeNull()
    expect(shownNumbers()).toEqual(range(6, 20))
  })

  test('15줄보다 짧은 코드 글은 모든 줄이 보이고, 빈 줄에도 줄 번호가 있다', () => {
    setupCode('a {\n\n    b;\n}')

    expect(shownNumbers()).toEqual([1, 2, 3, 4])
    expect(shownLines()[1]!.textContent).toBe('')
  })

  test('치는 중의 Tab은 포커스를 옮기지 않고 아무 일도 하지 않으며, 이어 누른 Enter는 판 입력이다', () => {
    const { input, type } = setupCode('a\nb')
    type('a')

    const notPrevented = fireEvent.keyDown(input, { key: 'Tab' })

    expect(notPrevented).toBe(false)
    expect(countByState('correct')).toBe(1)
    expect(cursorIndex()).toBe(1)

    type('\n')

    expect(charAt(1).getAttribute('data-state')).toBe('correct')
    expect(countByState('correct')).toBe(2)
  })

  test('Esc 메뉴가 열린 상태에서 Tab 다음 Enter는 처음부터 다시 하고, 그 Enter는 판 입력이 아니다', () => {
    const { input, type, ended } = setupCode('a\nb')
    type('a')
    fireEvent.keyDown(input, { key: 'Escape' })

    fireEvent.keyDown(input, { key: 'Tab' })
    expect(menu()).not.toBeNull()
    fireEvent.keyDown(input, { key: 'Enter' })

    expect(menu()).toBeNull()
    expect(countByState('pending')).toBe(3)
    expect(cursorIndex()).toBe(0)
    expect(ended).toHaveLength(0)
  })

  test('치는 중에는 입력란이 포커스를 잃은 상태에서 Tab 다음 Enter를 눌러도 처음부터 다시 하지 않는다', () => {
    const { input, type } = setupCode()
    type('a')
    fireEvent.blur(input)
    input.blur()

    expect(fireEvent.keyDown(document.body, { key: 'Tab' })).toBe(false)
    expect(guide()).not.toBeNull() // Tab은 이어 하지도 않는다
    fireEvent.keyDown(document.body, { key: 'Enter' })

    expect(countByState('correct')).toBe(1)
    expect(guide()).toBeNull()
    expect(document.activeElement).toBe(input)
  })

  test('Tab 다음의 Enter로 판이 끝나면 처음부터 다시 하지 않고 결과가 남는다', () => {
    const { input, type, nexts } = setupCode('a\n')
    input.addEventListener('keydown', () => flushSync(() => {}))
    type('a')

    fireEvent.keyDown(input, { key: 'Tab' })
    fireEvent.keyDown(input, { key: 'Enter' })

    expect(resultRegion()).not.toBeNull()
    expect(nexts).toHaveLength(0)
  })

  test('결과 화면에서 Tab 다음 Enter는 같은 글을 처음부터 다시 한다', () => {
    const { input, type, nexts } = setupCode('ab')
    type('ab')

    expect(fireEvent.keyDown(input, { key: 'Tab' })).toBe(false)
    fireEvent.keyDown(input, { key: 'Enter' })

    expect(resultRegion()).toBeNull()
    expect(countByState('pending')).toBe(2)
    expect(nexts).toHaveLength(0)
  })

  test('Esc 메뉴의 이어 하기를 누르면 이어 하고, 그 뒤의 Tab 다음 Enter는 다시 판 입력이다', () => {
    const { input, type } = setupCode('a\nb')
    type('a')
    fireEvent.keyDown(input, { key: 'Escape' })

    fireEvent.keyDown(input, { key: 'Tab' })
    fireEvent.click(screen.getByRole('button', { name: '이어 하기' }))
    fireEvent.keyDown(input, { key: 'Enter' })

    expect(menu()).toBeNull()
    expect(countByState('correct')).toBe(2)
  })

  test('입력기가 한글 상태이면 영어 글처럼 한/영 안내를 띄운다. 첫 입력은 무시하고, 치는 중에는 오타다', () => {
    const { input, type, advance } = setupCode('a;b')

    compose(input, 'ㅁ')
    expect(mismatchGuide()).not.toBeNull()
    fireEvent.compositionEnd(input, { data: 'ㅁ' })
    advance(3_000)
    expect(countByState('pending')).toBe(3)
    expect(metric('시간')).toBe('0:00')

    type('a')
    expect(mismatchGuide()).toBeNull()

    compose(input, 'ㅁ') // 기호 자리의 한글도 불일치다
    fireEvent.compositionEnd(input, { data: 'ㅁ' })

    expect(mismatchGuide()).not.toBeNull()
    expect(charAt(1).getAttribute('data-state')).toBe('incorrect')
  })

  test('Caps Lock이 켜진 채 치면 Enter에서도 안내가 뜨고, 끄고 치면 사라진다', () => {
    const { input, type } = setupCode('a\nbc')
    const capsLockGuide = () => screen.queryByText('Caps Lock이 켜져 있습니다')
    type('a')
    expect(capsLockGuide()).toBeNull()

    fireEvent.keyDown(input, { key: 'Enter', modifierCapsLock: true })
    expect(capsLockGuide()).not.toBeNull()
    expect(charAt(1).getAttribute('data-state')).toBe('correct')

    fireEvent.keyDown(input, { key: 'b', modifierCapsLock: false })
    fireEvent.input(input, { target: { value: 'b' }, data: 'b', inputType: 'insertText' })
    expect(capsLockGuide()).toBeNull()
  })
})

test('한국어 글에서 Enter는 판 입력이 아니다', () => {
  const { input, type } = setup()
  type('죽')

  fireEvent.keyDown(input, { key: 'Enter' })

  expect(countByState('incorrect')).toBe(0)
  expect(countByState('correct')).toBe(1)
})

test('한국어 글에는 줄 번호가 없다', () => {
  setup()

  expect(document.querySelector('[data-line-number]')).toBeNull()
})

describe('진행 막대', () => {
  const bar = () => screen.getByRole('progressbar', { name: '진행' })
  const progressText = () =>
    screen.getByRole('region', { name: '상태 막대' }).querySelector('.status-bar-progress-value')
      ?.textContent

  test('커서 앞 글자 비율을 정수 %로 보이고 접근성 값도 같다', () => {
    const { type } = setup()

    expect(bar().getAttribute('aria-valuemin')).toBe('0')
    expect(bar().getAttribute('aria-valuemax')).toBe('100')
    expect(bar().getAttribute('aria-valuenow')).toBe('0')
    expect(progressText()).toBe('0%')

    type('죽') // 6글자 중 1글자
    expect(bar().getAttribute('aria-valuenow')).toBe('16')
    expect(progressText()).toBe('16%')
    expect(within(screen.getByRole('region', { name: '상태 막대' })).getByText('진행')).toBeDefined()
  })

  test('틀리게 쳐도 커서 위치만 본다', () => {
    const { type } = setup()

    type('죽')
    type('을')

    expect(bar().getAttribute('aria-valuenow')).toBe('33')
  })

  test('다 치면 결과 화면에서도 100%로 남는다', () => {
    const { type } = setup()

    type('죽는 날까지')

    expect(bar().getAttribute('aria-valuenow')).toBe('100')
    expect(progressText()).toBe('100%')
  })

  test('그만두면 그만둔 자리에 남는다', () => {
    const { type, input } = setup()

    type('죽는')
    fireEvent.keyDown(input, { key: 'Escape' })
    fireEvent.click(screen.getByRole('button', { name: /그만두기/ }))

    expect(bar().getAttribute('aria-valuenow')).toBe('33')
  })
})

describe('치는 줄만 크게', () => {
  // jsdom은 글자 너비를 재지 못하므로, 글자 하나를 10px 폭으로 보이게 하고 원문 폭을 80px로 둔다.
  beforeEach(() => {
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(80)
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
      width: 10,
    } as DOMRect)
  })
  afterEach(() => vi.restoreAllMocks())

  const WORDS = 'aaaa bbbb cccc dddd eeee ffff'
  const lineEls = () => Array.from(document.querySelectorAll('.line'))
  const currentLines = () =>
    lineEls().flatMap((el, i) => (el.hasAttribute('data-current') ? [i] : []))

  function setupWords(language: 'en' | 'ko' | 'c' = 'en', source = WORDS) {
    const { clock } = manualClock()
    render(<Practice source={source} language={language} clock={clock} />)
    const input = screen.getByLabelText<HTMLInputElement>('연습 입력')
    return (text: string) =>
      fireEvent.input(input, { target: { value: text }, data: text, inputType: 'insertText' })
  }

  test('커서가 있는 줄에만 현재 줄 표시가 붙는다', () => {
    setupWords()

    expect(lineEls().length).toBeGreaterThan(1)
    expect(currentLines()).toEqual([0])
  })

  test('커서가 다음 줄로 넘어가면 현재 줄 표시가 따라가고 줄 나눔은 그대로다', () => {
    const type = setupWords()
    const before = lineEls().map((el) => el.textContent)

    type('aaaa ')

    expect(currentLines()).toEqual([1])
    expect(lineEls().map((el) => el.textContent)).toEqual(before)
  })

  test('다 치면 마지막 줄이 현재 줄이다', () => {
    const type = setupWords()

    type(WORDS)

    expect(currentLines()).toEqual([lineEls().length - 1])
  })

  test('한국어 글도 커서 줄에만 현재 줄 표시가 붙고 따라간다', () => {
    const type = setupWords('ko', '가가가가 나나나나 다다다다 라라라라 마마마마 바바바바')

    expect(currentLines()).toEqual([0])

    type('가가가가 ')

    expect(currentLines()).toEqual([1])
  })

  test('코드 글에는 현재 줄 표시가 없다', () => {
    setupWords('c', 'int a;\nint b;')

    expect(currentLines()).toEqual([])
  })
})

describe('아이폰 화면 키보드로 치던 낱말이 남은 채 다시 시작하기', () => {
  afterEach(() => vi.unstubAllGlobals())

  /**
   * iOS 한국어 화면 키보드의 키 하나. 조합 이벤트 없이 커서 앞 글자를 지우고 합친 글을 넣는다.
   * combined가 없으면 자모만 덧붙인다. 자세한 순서는 input-adapter.test.ts의 fakeIosKeyboard 참고.
   */
  function iosKey(input: HTMLInputElement, jamo: string, combined?: string) {
    fireEvent.keyDown(input, { key: jamo, keyCode: 0 })
    if (combined !== undefined) {
      const kept = Array.from(input.value).slice(0, -1).join('')
      fireEvent.input(input, { target: { value: kept }, inputType: 'deleteContentBackward' })
      fireEvent.input(input, {
        target: { value: kept + combined },
        data: combined,
        inputType: 'insertText',
      })
    } else {
      fireEvent.input(input, {
        target: { value: input.value + jamo },
        data: jamo,
        inputType: 'insertText',
      })
    }
  }

  /** 손가락 화면(pointer: coarse)을 흉내 낸다. jsdom에는 matchMedia가 없다. */
  function stubCoarsePointer() {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query === '(pointer: coarse)',
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    }))
  }

  test.each([
    {
      name: 'Tab 다음 Enter',
      restart: (input: HTMLInputElement) => {
        fireEvent.keyDown(input, { key: 'Tab' })
        fireEvent.keyDown(input, { key: 'Enter' })
      },
    },
    {
      name: 'Esc 메뉴의 처음부터 다시',
      restart: (input: HTMLInputElement) => {
        fireEvent.keyDown(input, { key: 'Escape' })
        fireEvent.click(screen.getByRole('button', { name: '처음부터 다시' }))
      },
    },
    {
      name: '손가락 화면의 처음부터 버튼',
      touch: true,
      restart: () => fireEvent.click(screen.getByRole('button', { name: '처음부터' })),
    },
  ])('$name: 새 판의 첫 칸에 남은 글자가 들어가지 않는다', ({ restart, touch }) => {
    if (touch) stubCoarsePointer()
    const { clock } = manualClock()
    render(<Practice source="한글" clock={clock} />)
    const input = screen.getByLabelText<HTMLInputElement>('연습 입력')
    for (const [jamo, combined] of [
      ['ㅎ'],
      ['ㅏ', '하'],
      ['ㄴ', '한'],
      ['ㄱ'],
      ['ㅡ', '그'],
      ['ㄹ', '글'],
    ] as const) {
      iosKey(input, jamo, combined)
    }
    expect(input.value).toBe('한글')

    // 입력란이 초점을 잃지 않은 채(blur 없이) 다시 시작한다.
    restart(input)
    iosKey(input, 'ㅇ')

    expect(countByState('correct')).toBe(0)
    expect(countByState('incorrect')).toBe(0)
    expect(input.value).toBe('ㅇ')
  })
})

describe('커서', () => {
  const cursors = () => Array.from(document.querySelectorAll<HTMLElement>('.source .cursor'))
  const cursor = () => cursors()[0]!
  const chars = () => Array.from(document.querySelectorAll<HTMLElement>('.source .char'))

  test('커서 막대는 원문 위에 하나만 있고 보조 기술에는 보이지 않는다', () => {
    setup()

    expect(cursors()).toHaveLength(1)
    expect(cursor().getAttribute('aria-hidden')).toBe('true')
  })

  test('조합 중이면 커서가 조합 중 글자 뒤에 붙고, 지금 칠 글자 표시는 그대로다', () => {
    const { input } = setup()

    compose(input, '주')

    expect(cursor().dataset.after).toBe('')
    expect(chars()[0]!.dataset.cursor).toBe('')
    expect(chars()[0]!.dataset.composing).toBe('neutral')
  })

  test('조합이 확정되면 커서는 다음 글자 앞에 있다', () => {
    const { input } = setup()
    compose(input, '죽')

    fireEvent.compositionEnd(input, { data: '죽' })

    expect(cursor().dataset.after).toBeUndefined()
    expect(chars()[1]!.dataset.cursor).toBe('')
  })

  test('영어 글은 조합이 없어 커서가 늘 지금 칠 글자 앞에 있다', () => {
    const { clock } = manualClock()
    render(<Practice source="Hi there" language="en" clock={clock} />)
    const input = screen.getByLabelText<HTMLInputElement>('연습 입력')

    fireEvent.input(input, { target: { value: 'H' }, data: 'H', inputType: 'insertText' })

    expect(cursor().dataset.after).toBeUndefined()
    expect(chars()[1]!.dataset.cursor).toBe('')
  })

  test('치기 전에는 깜빡인다', () => {
    setup()

    expect(cursor().dataset.blink).toBe('')
  })

  test('치는 동안은 깜빡이지 않고, 손을 멈추고 0.5초가 지나면 깜빡인다', () => {
    const { type, advance } = setup()

    type('죽')
    expect(cursor().dataset.blink).toBeUndefined()

    advance(400)
    expect(cursor().dataset.blink).toBeUndefined()

    advance(100)
    expect(cursor().dataset.blink).toBe('')

    type('는')
    expect(cursor().dataset.blink).toBeUndefined()
  })

  test('판이 끝나면 깜빡이지 않는다', () => {
    const { input, advance } = setup()

    fireEvent.keyDown(input, { key: 'Escape' })
    fireEvent.click(screen.getByRole('button', { name: /그만두기/ }))
    advance(1_000)

    expect(cursor().dataset.blink).toBeUndefined()
  })
})
