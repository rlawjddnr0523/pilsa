import { fireEvent } from '@testing-library/dom'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { applyInput, startAttempt, type AttemptInput } from './attempt'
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

/**
 * iOS 한국어 화면 키보드가 숨긴 입력란에 보내는 이벤트를 흉내 낸다(iOS의 브라우저는 모두 WebKit이다).
 * iPhone 17 시뮬레이터(iOS 26.5) Safari에서 두벌식 키를 눌러 기록한 순서를 따른다.
 * - 조합 이벤트(compositionstart/update/end)가 없고 isComposing은 늘 거짓이다.
 * - 자모 키는 keydown(key는 자모, keyCode 0) 뒤에 입력란의 글을 바꾼다. 앞 글자와 합쳐지면
 *   커서 앞 글자를 지우고(deleteContentBackward) 합친 글을 넣는다(insertText).
 *   받침이 다음 글자로 넘어가면 한 글자를 지우고 두 글자를 넣는다(장 + ㅡ → '자으').
 * - 지우기 키는 keydown(key 'Backspace', keyCode 8) 뒤에, 키보드가 기억하는 마지막 키를 되돌린다.
 *   바뀌는 글자 수만큼 한 글자씩 지우고 되돌린 글을 넣는다(음 → 으, 자으 → 장은 두 글자를 지운다).
 *   비어 있는 입력란에서 지우는 것은 브라우저가 이벤트를 보내지 않는다.
 * - 입력란이 비어 있으면 키보드는 합칠 글자가 없어 자모만 넣는다(#08의 오타가 이 경우다).
 * 출처: 시뮬레이터 기록, WebKit 버그 274700, facebook/lexical#5841, sisyphuslabs/doriterm#960·#1944.
 */
function fakeIosKeyboard(el: HTMLInputElement) {
  /** beforeinput이 막히지 않으면 입력란의 글을 바꾸고 input을 보낸다. */
  function change(inputType: string, data: string | null, value: string) {
    const notCancelled = fireEvent(
      el,
      new InputEvent('beforeinput', { inputType, data, bubbles: true, cancelable: true }),
    )
    if (!notCancelled) return
    fireEvent.input(el, { target: { value }, data, inputType, isComposing: false })
  }

  /** 커서 앞 count 글자를 한 글자씩 지우고 text를 넣는다. 빈 입력란에서 지우는 것은 이벤트가 없다. */
  function replace(count: number, text: string) {
    for (let i = 0; i < count && el.value !== ''; i++) {
      change('deleteContentBackward', null, el.value.slice(0, -1))
    }
    if (text !== '') change('insertText', text, el.value + text)
  }

  /**
   * 자모 키를 누른다. 앞 글자와 합쳐지면 combined는 합친 결과이고, replaced는 키보드가 바꾸는 글자 수다.
   * 입력란이 비어 있으면 합칠 글자가 없어 자모만 넣는다.
   */
  function key(jamo: string, combined?: string, replaced = 1) {
    fireEvent.keyDown(el, { key: jamo, keyCode: 0 })
    if (combined !== undefined && el.value !== '') replace(replaced, combined)
    else change('insertText', jamo, el.value + jamo)
  }

  /** 자모 키를 차례로 누른다. 각 항목은 자모 하나이거나 [자모, 합친 결과, 바꾸는 글자 수]다. */
  function keys(...presses: (string | [string, string] | [string, string, number])[]) {
    for (const press of presses) {
      if (typeof press === 'string') key(press)
      else key(press[0], press[1], press[2])
    }
  }

  /** 조합 없는 글자(공백, 문장부호)를 넣는다. */
  function insertText(char: string) {
    fireEvent.keyDown(el, { key: char, keyCode: char === ' ' ? 32 : 0 })
    change('insertText', char, el.value + char)
  }

  /**
   * 지우기 키를 누른다. 막히지 않으면 키보드가 커서 앞 replaced 글자를 지우고 restored를 넣는다
   * (마지막 키를 되돌린 글). keydown이 막히지 않았으면 참이다.
   */
  function backspace(restored = '', replaced = 1): boolean {
    const notCancelled = fireEvent.keyDown(el, { key: 'Backspace', keyCode: 8 })
    if (notCancelled) replace(replaced, restored)
    return notCancelled
  }

  return { keys, insertText, backspace }
}

/** 받은 입력에서 치는 중인 글자가 잠깐 비는 것(앞 글자를 지우고 합친 글을 넣는 사이)을 뺀다. */
function withoutEmptyCompose(events: AttemptInput[]): AttemptInput[] {
  return events.filter((event) => !(event.type === 'compose' && event.text === ''))
}

/** 받은 입력을 원문에서 시작한 판에 차례로 넣는다. */
function playReceived(source: string) {
  return received.reduce(
    (attempt, event, i) => applyInput(attempt, event, i),
    startAttempt(source),
  )
}

describe('iOS 한국어 화면 키보드', () => {
  test("'한글은 자음'을 치면 한 칸에 한 글자씩 들어간다", () => {
    const ios = fakeIosKeyboard(input)

    ios.keys('ㅎ', ['ㅏ', '하'], ['ㄴ', '한'], 'ㄱ', ['ㅡ', '그'], ['ㄹ', '글'])
    ios.keys('ㅇ', ['ㅡ', '으'], ['ㄴ', '은'])
    ios.insertText(' ')
    ios.keys('ㅈ', ['ㅏ', '자'], ['ㅇ', '장'], ['ㅡ', '자으'], ['ㅁ', '음'])

    expect(withoutEmptyCompose(received)).toEqual([
      { type: 'compose', text: 'ㅎ' },
      { type: 'compose', text: '하' },
      { type: 'compose', text: '한' },
      { type: 'confirm', text: '한' },
      { type: 'compose', text: 'ㄱ' },
      { type: 'compose', text: '그' },
      { type: 'compose', text: '글' },
      { type: 'confirm', text: '글' },
      { type: 'compose', text: 'ㅇ' },
      { type: 'compose', text: '으' },
      { type: 'compose', text: '은' },
      { type: 'confirm', text: '은 ' },
      { type: 'compose', text: 'ㅈ' },
      { type: 'compose', text: '자' },
      { type: 'compose', text: '장' },
      { type: 'confirm', text: '자' }, // 장 + ㅡ → 자으: ㅇ이 다음 글자로 넘어간다
      { type: 'compose', text: '으' },
      { type: 'compose', text: '음' },
    ])
    const state = playReceived('한글은 자음')
    expect(state.chars.map((char) => char.status)).toEqual([
      'correct',
      'correct',
      'correct',
      'correct',
      'correct',
      'pending',
    ])
    expect(state.composingText).toBe('음')
  })

  test('입력란에는 키보드가 고치고 있는 낱말이 남고, 공백을 치면 비워진다', () => {
    const ios = fakeIosKeyboard(input)
    const values: string[] = []

    ios.keys('ㅎ', ['ㅏ', '하'], ['ㄴ', '한'])
    values.push(input.value)
    ios.keys('ㄱ')
    values.push(input.value)
    ios.insertText(' ')
    values.push(input.value)

    expect(values).toEqual(['한', '한ㄱ', ''])
  })

  test("받침이 다음 글자로 넘어가면(한 + ㅏ → 하나) '하'를 확정하고 '나'를 치는 중으로 둔다", () => {
    const ios = fakeIosKeyboard(input)

    ios.keys('ㅎ', ['ㅏ', '하'], ['ㄴ', '한'])
    received = []
    ios.keys(['ㅏ', '하나'])

    expect(withoutEmptyCompose(received)).toEqual([
      { type: 'confirm', text: '하' },
      { type: 'compose', text: '나' },
    ])
  })

  test('지우기 키는 치는 중인 글자를 키보드에 맡기고, 입력란이 비면 확정된 글자를 지운다', () => {
    const ios = fakeIosKeyboard(input)
    ios.keys('ㄱ', ['ㅏ', '가'])
    ios.insertText(' ')
    ios.keys('ㅎ', ['ㅏ', '하'], ['ㄴ', '한'])
    const typed = received.length

    const notCancelled = [ios.backspace('하'), ios.backspace('ㅎ'), ios.backspace()]
    const cancelled = ios.backspace()

    expect(notCancelled).toEqual([true, true, true])
    expect(cancelled).toBe(false)
    const erasing = received.slice(typed)
    expect(withoutEmptyCompose(erasing)).toEqual([
      { type: 'compose', text: '하' },
      { type: 'compose', text: 'ㅎ' },
      { type: 'delete' },
    ])
    expect(erasing.at(-2)).toEqual({ type: 'compose', text: '' })
    // '가 '를 치고 '한'을 다 지운 뒤 공백까지 지웠다.
    expect(playReceived('가 한').cursor).toBe(1)
  })

  test("받침이 넘어간 뒤 지우면 키보드가 앞 글자까지 되돌린다(자으 → 장)", () => {
    const ios = fakeIosKeyboard(input)
    ios.keys('ㅈ', ['ㅏ', '자'], ['ㅇ', '장'], ['ㅡ', '자으'])
    received = []

    ios.backspace('장', 2)

    expect(received).toEqual([
      { type: 'compose', text: '' },
      { type: 'delete' },
      { type: 'compose', text: '장' },
    ])
    expect(input.value).toBe('장')
  })

  test('되돌린 글자를 판도 따라가 다시 치면 맞게 들어간다', () => {
    const ios = fakeIosKeyboard(input)

    ios.keys('ㅈ', ['ㅏ', '자'], ['ㅇ', '장'], ['ㅡ', '자으'])
    ios.backspace('장', 2)
    ios.keys(['ㅡ', '자으'], ['ㅁ', '음'])

    const state = playReceived('자음')
    expect(state.chars.map((char) => char.status)).toEqual(['correct', 'pending'])
    expect(state.composingText).toBe('음')
    expect(state.fixedTypoCount).toBe(0)
  })

  test('지운 뒤 다시 치면 이어서 합쳐진다', () => {
    const ios = fakeIosKeyboard(input)

    ios.keys('ㅎ', ['ㅏ', '하'], ['ㄴ', '한'])
    ios.backspace('하')
    ios.keys(['ㄹ', '할'])

    expect(withoutEmptyCompose(received).at(-1)).toEqual({ type: 'compose', text: '할' })
    expect(input.value).toBe('할')
  })

  test('문장부호를 치면 치는 중인 글자와 함께 확정된다', () => {
    const ios = fakeIosKeyboard(input)

    ios.keys('ㄷ', ['ㅏ', '다'])
    ios.insertText('.')

    expect(withoutEmptyCompose(received)).toEqual([
      { type: 'compose', text: 'ㄷ' },
      { type: 'compose', text: '다' },
      { type: 'confirm', text: '다.' },
    ])
    expect(input.value).toBe('')
  })

  test('입력란에서 초점이 빠지면 치는 중인 글자를 확정한다(컴퓨터 키보드의 조합처럼)', () => {
    const ios = fakeIosKeyboard(input)

    ios.keys('ㄷ', ['ㅏ', '다'], 'ㄹ')
    fireEvent.blur(input)

    expect(withoutEmptyCompose(received).at(-1)).toEqual({ type: 'confirm', text: 'ㄹ' })
    expect(input.value).toBe('')
  })

  test('Enter를 받는 글에서는 치는 중인 글자를 먼저 확정한다', () => {
    detach()
    detach = attachInputAdapter(input, (event) => received.push(event), { takesEnter: () => true })
    const ios = fakeIosKeyboard(input)

    ios.keys('ㄷ', ['ㅏ', '다'])
    fireEvent.keyDown(input, { key: 'Enter', keyCode: 13 })

    expect(withoutEmptyCompose(received)).toEqual([
      { type: 'compose', text: 'ㄷ' },
      { type: 'compose', text: '다' },
      { type: 'confirm', text: '다' },
      { type: 'confirm', text: '\n' },
    ])
    expect(input.value).toBe('')
  })

  test("'하나 한강'을 시뮬레이터에서 기록한 순서대로 치면 한 칸에 한 글자씩 들어간다", () => {
    const ios = fakeIosKeyboard(input)

    ios.keys('ㅎ', ['ㅏ', '하'], ['ㄴ', '한'], ['ㅏ', '하나'])
    ios.insertText(' ')
    // 한 + ㄱ은 겹받침이 아니므로 합치지 않고 ㄱ만 넣는다(입력란은 '한ㄱ').
    ios.keys('ㅎ', ['ㅏ', '하'], ['ㄴ', '한'], 'ㄱ', ['ㅏ', '가'], ['ㅇ', '강'])

    expect(withoutEmptyCompose(received)).toEqual([
      { type: 'compose', text: 'ㅎ' },
      { type: 'compose', text: '하' },
      { type: 'compose', text: '한' },
      { type: 'confirm', text: '하' },
      { type: 'compose', text: '나' },
      { type: 'confirm', text: '나 ' },
      { type: 'compose', text: 'ㅎ' },
      { type: 'compose', text: '하' },
      { type: 'compose', text: '한' },
      { type: 'confirm', text: '한' },
      { type: 'compose', text: 'ㄱ' },
      { type: 'compose', text: '가' },
      { type: 'compose', text: '강' },
    ])
    const state = playReceived('하나 한강')
    expect(state.chars.map((char) => char.status)).toEqual([
      'correct',
      'correct',
      'correct',
      'correct',
      'pending',
    ])
    expect(state.composingText).toBe('강')
    expect(input.value).toBe('한강')
  })

  test('남겨 둔 낱말을 단어째 지우면(deleteWordBackward) 판에서도 그 낱말을 지운다', () => {
    const ios = fakeIosKeyboard(input)
    ios.keys('ㄱ', ['ㅏ', '가'])
    ios.insertText(' ')
    ios.keys('ㅎ', ['ㅏ', '하'], ['ㄴ', '한'], 'ㄱ', ['ㅡ', '그'], ['ㄹ', '글'])
    received = []

    // 하드웨어 키보드의 Option+Backspace: 입력란에 낱말이 있으면 막지 않고 브라우저가 지운다.
    const notCancelled = fireEvent.keyDown(input, { key: 'Backspace', keyCode: 8, altKey: true })
    fireEvent.input(input, { target: { value: '' }, inputType: 'deleteWordBackward' })

    expect(notCancelled).toBe(true)
    expect(received).toEqual([{ type: 'compose', text: '' }, { type: 'delete' }])
    expect(input.value).toBe('')

    // 입력란이 비었으므로 다음 Option+Backspace는 지금처럼 앱이 막고 단어를 지운다.
    expect(fireEvent.keyDown(input, { key: 'Backspace', keyCode: 8, altKey: true })).toBe(false)
    expect(received.at(-1)).toEqual({ type: 'deleteWord' })
  })

  test('입력란이 비어 있을 때 온 deleteWordBackward는 판 입력이 없다(컴퓨터 키보드)', () => {
    fireEvent.input(input, { target: { value: '' }, inputType: 'deleteWordBackward' })

    expect(received).toEqual([])
    expect(input.value).toBe('')
  })

  test('남겨 둔 낱말 뒤에서 조합이 시작되면 그 낱말을 확정하고 조합을 따른다', () => {
    const ios = fakeIosKeyboard(input)
    ios.keys('ㄷ', ['ㅏ', '다'])

    const ime = fakeIme(input, 'chrome')
    ime.compose('한')
    ime.confirm()

    expect(withoutEmptyCompose(received)).toEqual([
      { type: 'compose', text: 'ㄷ' },
      { type: 'compose', text: '다' },
      { type: 'confirm', text: '다' },
      { type: 'compose', text: '한' },
      { type: 'confirm', text: '한' },
    ])
    expect(input.value).toBe('')
  })

  test('남겨 둔 낱말을 하드웨어 Backspace로 지우면 판도 따라 지운다', () => {
    const ios = fakeIosKeyboard(input)
    ios.keys('ㅎ', ['ㅏ', '하'], ['ㄴ', '한'], 'ㄱ', ['ㅡ', '그'], ['ㄹ', '글'])
    received = []

    // 하드웨어 키보드는 글자째 지운다. 입력란에 낱말이 있으면 Backspace를 막지 않는다.
    const first = fireEvent.keyDown(input, { key: 'Backspace', keyCode: 8 })
    fireEvent.input(input, { target: { value: '한' }, inputType: 'deleteContentBackward' })
    const second = fireEvent.keyDown(input, { key: 'Backspace', keyCode: 8 })
    fireEvent.input(input, { target: { value: '' }, inputType: 'deleteContentBackward' })

    expect([first, second]).toEqual([true, true])
    expect(received).toEqual([{ type: 'compose', text: '' }, { type: 'delete' }])
    expect(input.value).toBe('')
  })

  test('남겨 둔 낱말이 되돌리기(historyUndo)로 바뀌면 판 입력 없이 입력란을 되돌린다', () => {
    const ios = fakeIosKeyboard(input)
    ios.keys('ㄷ', ['ㅏ', '다'])
    received = []

    fireEvent.input(input, { target: { value: 'ㄷ' }, inputType: 'historyUndo' })

    expect(received).toEqual([])
    expect(input.value).toBe('다')
  })

  test('남겨 둔 낱말 뒤에 수정자 키로 만든 글자는 받지 않고, 낱말은 이어서 합쳐진다', () => {
    const ios = fakeIosKeyboard(input)
    ios.keys('ㄷ', ['ㅏ', '다'])
    received = []

    fireEvent.keyDown(input, { key: '®', altKey: true })
    fireEvent.input(input, { target: { value: '다®' }, data: '®', inputType: 'insertText' })
    expect(received).toEqual([])
    expect(input.value).toBe('다')

    ios.keys(['ㄹ', '달'])
    expect(withoutEmptyCompose(received)).toEqual([{ type: 'compose', text: '달' }])
  })

  test('키보드가 입력란을 비운 뒤 초점이 빠지면, 다시 들어온 음절은 조합 없이 확정된 글자다', () => {
    const ios = fakeIosKeyboard(input)
    ios.keys('ㄱ')
    ios.backspace()
    fireEvent.blur(input)
    received = []

    // keydown 없이 음절이 들어오는 경우(자동 완성 등)
    fireEvent.input(input, { target: { value: '가' }, data: '가', inputType: 'insertText' })

    expect(received).toEqual([{ type: 'confirm', text: '가' }])
    expect(input.value).toBe('')
  })

  test('판을 다시 시작하며 reset하면 남겨 둔 낱말을 확정하지 않고 버린다', () => {
    detach()
    const adapter = attachInputAdapter(input, (event) => received.push(event))
    detach = adapter
    const ios = fakeIosKeyboard(input)
    ios.keys('ㅎ', ['ㅏ', '하'], ['ㄴ', '한'], 'ㄱ', ['ㅡ', '그'], ['ㄹ', '글'])
    expect(input.value).toBe('한글')
    received = []

    adapter.reset()
    ios.keys('ㅇ')

    // 새 판의 첫 칸에 '글'이 확정되지 않는다.
    expect(received).toEqual([{ type: 'compose', text: 'ㅇ' }])
    expect(input.value).toBe('ㅇ')
  })

  test('reset은 컴퓨터 키보드의 조합 중 글자를 건드리지 않는다', () => {
    detach()
    const adapter = attachInputAdapter(input, (event) => received.push(event))
    detach = adapter
    const ime = fakeIme(input, 'chrome')
    ime.compose('한')

    adapter.reset()
    expect(input.value).toBe('한')
    ime.confirm()

    expect(received).toEqual([
      { type: 'compose', text: '한' },
      { type: 'confirm', text: '한' },
    ])
  })

  test('한 번에 바꾸는 insertReplacementText도 같은 방법으로 읽는다', () => {
    fireEvent.keyDown(input, { key: 'ㅎ', keyCode: 0 })
    fireEvent.input(input, { target: { value: 'ㅎ' }, data: 'ㅎ', inputType: 'insertText' })
    fireEvent.keyDown(input, { key: 'ㅏ', keyCode: 0 })
    fireEvent.input(input, {
      target: { value: '하' },
      data: '하',
      inputType: 'insertReplacementText',
    })

    expect(received).toEqual([
      { type: 'compose', text: 'ㅎ' },
      { type: 'compose', text: '하' },
    ])
  })
})
