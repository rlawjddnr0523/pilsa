import { fireEvent } from '@testing-library/dom'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import type { AttemptInput } from './attempt'
import { attachInputAdapter } from './input-adapter'

type Browser = 'chrome' | 'safari'

/**
 * 브라우저가 OS 한글 입력기와 함께 보내는 이벤트를 흉내 낸다.
 * 두 브라우저는 글자를 확정할 때 순서가 다르다.
 * - Chrome: 마지막 input(조합 중)을 보낸 뒤 compositionend를 보낸다.
 * - Safari: compositionend를 먼저 보내고, 확정 글자를 다시 넣은 뒤 input(조합 끝)을 보낸다.
 */
function fakeIme(el: HTMLInputElement, browser: Browser) {
  // 조합이 시작될 때 입력란에 있던 글. 조합 중 글자는 그 뒤에 붙는다.
  let base: string | null = null
  let composingText = ''

  function fireComposingInput(text: string) {
    fireEvent.input(el, {
      target: { value: base + text },
      data: text,
      inputType: 'insertCompositionText',
      isComposing: true,
    })
  }

  function compose(text: string) {
    if (base === null) {
      base = el.value
      fireEvent.compositionStart(el, { data: '' })
    }
    composingText = text
    fireEvent.compositionUpdate(el, { data: text })
    fireComposingInput(text)
  }

  /** 조합 중 글자를 확정한다. 도깨비불이 풀릴 때처럼 조합 중 글자와 다른 글자로 확정할 수도 있다. */
  function confirm(text = composingText) {
    if (base === null) return
    if (browser === 'chrome') {
      fireEvent.compositionUpdate(el, { data: text })
      fireComposingInput(text)
      fireEvent.compositionEnd(el, { data: text })
    } else {
      fireEvent.compositionEnd(el, { data: text })
      // 조합 중 글자가 그대로 있으면 그 자리를 확정 글자로 바꾸고, 누가 지웠으면 확정 글자를 새로 넣는다.
      const value = el.value === base + composingText ? base + text : el.value + text
      fireEvent.input(el, {
        target: { value },
        data: text,
        inputType: 'insertFromComposition',
        isComposing: false,
      })
    }
    base = null
    composingText = ''
  }

  /** 조합 없이 글자 하나를 넣는다(공백, 문장부호). 조합 중이면 먼저 확정된다. */
  function insertText(char: string) {
    confirm()
    fireEvent.input(el, {
      target: { value: el.value + char },
      data: char,
      inputType: 'insertText',
      isComposing: false,
    })
  }

  return { compose, confirm, insertText }
}

let input: HTMLInputElement
let received: AttemptInput[]
let detach: () => void

beforeEach(() => {
  input = document.createElement('input')
  document.body.append(input)
  received = []
  detach = attachInputAdapter(input, (event) => received.push(event))
})

afterEach(() => {
  detach()
  input.remove()
})

describe.each<Browser>(['chrome', 'safari'])('%s 순서', (browser) => {
  test("'한글 '을 치면 같은 입력 이벤트로 바뀐다", () => {
    const ime = fakeIme(input, browser)

    ime.compose('ㅎ')
    ime.compose('하')
    ime.compose('한')
    ime.confirm() // 다음 글자를 치기 시작하면 앞 글자가 확정된다
    ime.compose('ㄱ')
    ime.compose('그')
    ime.compose('글')
    ime.insertText(' ')

    expect(received).toEqual([
      { type: 'compose', text: 'ㅎ' },
      { type: 'compose', text: '하' },
      { type: 'compose', text: '한' },
      { type: 'confirm', text: '한' },
      { type: 'compose', text: 'ㄱ' },
      { type: 'compose', text: '그' },
      { type: 'compose', text: '글' },
      { type: 'confirm', text: '글' },
      { type: 'confirm', text: ' ' },
    ])
  })

  test('입력란에는 조합 중 글자만 남고, 확정되면 비워진다', () => {
    const ime = fakeIme(input, browser)
    const values: string[] = []

    ime.compose('하')
    values.push(input.value)
    ime.confirm()
    values.push(input.value)
    ime.compose('ㄴ')
    values.push(input.value)
    ime.insertText('.')
    values.push(input.value)

    expect(values).toEqual(['하', '', 'ㄴ', ''])
  })

  test("도깨비불이 풀리면 조합 중이던 '한'이 아니라 확정된 '하'를 알린다", () => {
    const ime = fakeIme(input, browser)

    ime.compose('ㅎ')
    ime.compose('하')
    ime.compose('한') // '하나'를 치는 중
    ime.confirm('하') // ㅏ를 치면 ㄴ이 다음 글자로 넘어간다
    ime.compose('나')
    ime.confirm()

    // Chrome은 확정 직전에 확정 글자를 조합 중 글자로 한 번 더 알린다. 곧바로 확정되므로 판 상태는 같다.
    expect(received.filter((event) => event.type === 'confirm')).toEqual([
      { type: 'confirm', text: '하' },
      { type: 'confirm', text: '나' },
    ])
    expect(input.value).toBe('')
  })
})

describe('영어 글자 입력 (조합 없음)', () => {
  /** 입력기가 영문 상태일 때처럼 keydown 뒤에 조합 없이 글자 하나를 넣는다. 대문자는 Shift와 함께 친다. */
  function typeKey(char: string) {
    fireEvent.keyDown(input, { key: char, shiftKey: char !== char.toLowerCase() })
    fireEvent.input(input, {
      target: { value: input.value + char },
      data: char,
      inputType: 'insertText',
      isComposing: false,
    })
  }

  test("\"Hi, it's well-known.\"를 치면 글자마다 확정 입력 이벤트로 바뀐다", () => {
    const text = "Hi, it's well-known."
    for (const char of text) typeKey(char)

    expect(received).toEqual(Array.from(text, (char) => ({ type: 'confirm', text: char })))
  })

  test('글자가 확정될 때마다 입력란이 비워진다', () => {
    const values: string[] = []
    for (const char of 'Ab 1') {
      typeKey(char)
      values.push(input.value)
    }

    expect(values).toEqual(['', '', '', ''])
  })

  test('영어 글자를 치다가 Backspace와 Option+Backspace는 지우기와 단어 지우기가 된다', () => {
    typeKey('a')
    fireEvent.keyDown(input, { key: 'Backspace' })
    typeKey('b')
    fireEvent.keyDown(input, { key: 'Backspace', altKey: true })

    expect(received).toEqual([
      { type: 'confirm', text: 'a' },
      { type: 'delete' },
      { type: 'confirm', text: 'b' },
      { type: 'deleteWord' },
    ])
  })
})

describe('Caps Lock 상태 전달', () => {
  /** keydown 뒤에 조합 없이 글자 하나를 넣는다. 브라우저는 keydown으로 Caps Lock 상태를 알린다. */
  function typeKey(char: string, capsLock: boolean) {
    fireEvent.keyDown(input, { key: char, modifierCapsLock: capsLock })
    fireEvent.input(input, {
      target: { value: input.value + char },
      data: char,
      inputType: 'insertText',
      isComposing: false,
    })
  }

  test('Caps Lock이 켜진 채 친 글자는 Caps Lock이 켜져 있었다고 알린다', () => {
    typeKey('A', true)
    typeKey('B', true)

    expect(received).toEqual([
      { type: 'confirm', text: 'A', capsLock: true },
      { type: 'confirm', text: 'B', capsLock: true },
    ])
  })

  test('Caps Lock을 끄고 처음 들어온 입력은 꺼졌다고 알리고, 그 뒤로는 알리지 않는다', () => {
    typeKey('A', true)
    fireEvent.keyDown(input, { key: 'Backspace', modifierCapsLock: false })
    typeKey('a', false)

    expect(received).toEqual([
      { type: 'confirm', text: 'A', capsLock: true },
      { type: 'delete', capsLock: false },
      { type: 'confirm', text: 'a' },
    ])
  })

  test('입력기가 한글 상태일 때의 조합 중 글자에도 Caps Lock 상태를 알린다', () => {
    const ime = fakeIme(input, 'chrome')
    fireEvent.keyDown(input, { key: 'Process', keyCode: 229, modifierCapsLock: true })
    ime.compose('ㅗ')

    expect(received).toEqual([{ type: 'compose', text: 'ㅗ', capsLock: true }])
  })
})

describe('지우기', () => {
  test('조합 중이 아닐 때 Backspace는 지우기가 된다', () => {
    const notCancelled = fireEvent.keyDown(input, { key: 'Backspace' })

    expect(received).toEqual([{ type: 'delete' }])
    expect(notCancelled).toBe(false)
  })

  test.each([
    { name: 'Option+Backspace', init: { key: 'Backspace', altKey: true } },
    { name: 'Ctrl+Backspace', init: { key: 'Backspace', ctrlKey: true } },
  ])('$name 키는 단어 지우기가 된다', ({ init }) => {
    fireEvent.keyDown(input, init)

    expect(received).toEqual([{ type: 'deleteWord' }])
  })

  test('Cmd+Backspace는 판 입력으로 바꾸지 않고 브라우저에 넘긴다', () => {
    expect(fireEvent.keyDown(input, { key: 'Backspace', metaKey: true })).toBe(true)
    expect(received).toEqual([])
  })

  test.each<Browser>(['chrome', 'safari'])(
    '%s: 조합 중 Backspace는 OS 입력기에 맡긴다',
    (browser) => {
      const ime = fakeIme(input, browser)
      ime.compose('한')
      received = []

      // 조합 중 keydown은 isComposing이 켜져 있고, Safari는 keyCode 229로 알린다.
      const init = browser === 'chrome' ? { isComposing: true } : { keyCode: 229 }
      const notCancelled = fireEvent.keyDown(input, { key: 'Backspace', ...init })
      fireEvent.keyDown(input, { key: 'Backspace', altKey: true, ...init })
      ime.compose('하')

      expect(notCancelled).toBe(true)
      expect(received).toEqual([{ type: 'compose', text: '하' }])
    },
  )
})

describe('붙여넣기', () => {
  function beforeInput(inputType: string): boolean {
    const event = new InputEvent('beforeinput', {
      inputType,
      data: '복사한 글',
      bubbles: true,
      cancelable: true,
    })
    return fireEvent(input, event)
  }

  test('붙여넣기와 끌어다 놓기는 막힌다', () => {
    expect(fireEvent.paste(input)).toBe(false)
    expect(fireEvent.drop(input)).toBe(false)
  })

  test.each(['insertFromPaste', 'insertFromDrop', 'insertFromYank'])(
    '%s 입력은 막힌다',
    (inputType) => {
      expect(beforeInput(inputType)).toBe(false)
    },
  )

  test.each(['insertText', 'insertCompositionText', 'insertFromComposition'])(
    '%s 입력은 막지 않는다',
    (inputType) => {
      expect(beforeInput(inputType)).toBe(true)
    },
  )
})

describe('브라우저 단축키', () => {
  test.each([
    { key: 'r', metaKey: true },
    { key: 'r', ctrlKey: true },
    { key: 'ArrowLeft', altKey: true },
    { key: 'z', metaKey: true },
  ])('$key + 수정자 키는 막지 않고 판 입력으로 바꾸지 않는다', (init) => {
    expect(fireEvent.keyDown(input, init)).toBe(true)
    expect(received).toEqual([])
  })

  test('되돌리기처럼 조합 밖에서 바뀐 글은 판 입력으로 바꾸지 않고 비운다', () => {
    fireEvent.input(input, {
      target: { value: '되살아난 글' },
      inputType: 'historyUndo',
      isComposing: false,
    })

    expect(received).toEqual([])
    expect(input.value).toBe('')
  })
})

test('떼어 내면 더 이상 입력을 알리지 않는다', () => {
  detach()
  fakeIme(input, 'chrome').insertText(' ')

  expect(received).toEqual([])
})

describe('수정자 키로 만든 글자', () => {
  function insertText(char: string) {
    fireEvent.input(input, {
      target: { value: input.value + char },
      data: char,
      inputType: 'insertText',
      isComposing: false,
    })
  }

  test.each([
    { name: 'Option+r', init: { key: '®', altKey: true }, char: '®' },
    { name: 'AltGr+q', init: { key: '@', ctrlKey: true, altKey: true }, char: '@' },
  ])('$name 키로 들어온 글자는 버리고 입력란도 비운다', ({ init, char }) => {
    fireEvent.keyDown(input, init)
    insertText(char)

    expect(received).toEqual([])
    expect(input.value).toBe('')
  })

  test('Option으로 시작한 조합은 확정돼도 버린다', () => {
    fireEvent.keyDown(input, { key: 'Dead', altKey: true }) // Option+e
    fireEvent.compositionStart(input, { data: '' })
    fireEvent.compositionUpdate(input, { data: '´' })
    fireEvent.keyDown(input, { key: 'e' })
    fireEvent.compositionUpdate(input, { data: 'é' })
    fireEvent.compositionEnd(input, { data: 'é' })

    expect(received).toEqual([])
    expect(input.value).toBe('')
  })

  test('수정자 키 없이 다시 치면 그 글자는 받는다', () => {
    fireEvent.keyDown(input, { key: '®', altKey: true })
    insertText('®')
    fireEvent.keyDown(input, { key: ' ' })
    insertText(' ')

    expect(received).toEqual([{ type: 'confirm', text: ' ' }])
  })

  test('조합 중이던 한글은 Option을 눌러 확정돼도 받는다', () => {
    const ime = fakeIme(input, 'chrome')

    ime.compose('한')
    fireEvent.keyDown(input, { key: '®', altKey: true })
    ime.insertText('®')

    expect(received).toEqual([
      { type: 'compose', text: '한' },
      { type: 'confirm', text: '한' },
    ])
  })
})

describe('Enter', () => {
  /** Enter를 판 입력으로 받는 어댑터를 새로 붙인다. 코드 글에서 쓰는 방식이다. */
  function takeEnter(takesEnter: () => boolean = () => true) {
    detach()
    detach = attachInputAdapter(input, (event) => received.push(event), { takesEnter })
  }

  test('Enter를 받기로 하면 줄바꿈 확정 입력으로 바꾸고 기본 동작을 막는다', () => {
    takeEnter()

    const notCancelled = fireEvent.keyDown(input, { key: 'Enter' })

    expect(received).toEqual([{ type: 'confirm', text: '\n' }])
    expect(notCancelled).toBe(false)
  })

  test('Enter를 받지 않으면(한국어와 영어 글) 입력도 만들지 않고 막지도 않는다', () => {
    expect(fireEvent.keyDown(input, { key: 'Enter' })).toBe(true)
    expect(received).toEqual([])
  })

  test('지금 받지 않는다고 하면 Enter를 브라우저와 앱에 넘긴다', () => {
    takeEnter(() => false)

    expect(fireEvent.keyDown(input, { key: 'Enter' })).toBe(true)
    expect(received).toEqual([])
  })

  test.each([
    { name: 'Cmd', init: { metaKey: true } },
    { name: 'Ctrl', init: { ctrlKey: true } },
    { name: 'Option', init: { altKey: true } },
  ])('$name+Enter는 판 입력으로 바꾸지 않는다', ({ init }) => {
    takeEnter()

    expect(fireEvent.keyDown(input, { key: 'Enter', ...init })).toBe(true)
    expect(received).toEqual([])
  })

  test.each([
    { browser: 'chrome', init: { isComposing: true } },
    { browser: 'safari', init: { keyCode: 229 } },
  ])('$browser: 조합을 확정하는 Enter는 입력기의 키다', ({ init }) => {
    takeEnter()

    fireEvent.keyDown(input, { key: 'Enter', ...init })

    expect(received).toEqual([])
  })

  test('눌린 채 반복되는 Enter는 판 입력으로 바꾸지 않는다', () => {
    takeEnter()

    fireEvent.keyDown(input, { key: 'Enter' })
    fireEvent.keyDown(input, { key: 'Enter', repeat: true })

    expect(received).toEqual([{ type: 'confirm', text: '\n' }])
  })

  test('Caps Lock이 켜진 채 친 Enter도 Caps Lock 상태를 알린다', () => {
    takeEnter()

    fireEvent.keyDown(input, { key: 'Enter', modifierCapsLock: true })

    expect(received).toEqual([{ type: 'confirm', text: '\n', capsLock: true }])
  })
})
