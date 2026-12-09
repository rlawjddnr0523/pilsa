// 입력 어댑터: 숨긴 입력란에 들어오는 브라우저 이벤트를 브라우저와 상관없는 입력(AttemptInput)으로 바꾼다.
// 브라우저마다 다른 조합 이벤트 순서는 여기서만 다룬다. ADR-0001 참고.
//
// 글자를 합치는 방법은 두 가지다.
// - 컴퓨터 키보드의 OS 입력기는 조합 이벤트(compositionstart/update/end)로 조합 중 글자를 알린다.
// - iOS 한국어 화면 키보드는 조합 이벤트 없이 입력란의 글을 바꿔 가며 합친다. 커서 앞 글자를 지우고
//   (deleteContentBackward) 합친 글을 넣는다(insertText). 받침이 넘어가면 두 글자를 넣는다(한 → 하나).
//   지우기 키는 키보드가 기억하는 마지막 키를 되돌려 앞 글자까지 바꿀 수 있다(자으 → 장).
//   그래서 키보드가 고치고 있는 낱말을 입력란에 그대로 두고, 입력란이 바뀐 만큼 판에 옮긴다.
//   마지막 한글 글자는 조합 중 글자, 그 앞은 확정된 글자이고, 사라진 확정 글자는 지운다.
//   글자는 늘 자모 하나를 넣는 것으로 시작하므로, 빈 입력란에 자모가 들어오면 이 방법으로 읽기 시작한다.
//   WebKit 버그 274700 참고.

import type { AttemptInput } from './attempt'
import { isJamo } from './hangul'
import { isHangul } from './script'

// 조합 밖에서 입력란의 글을 바꾸는 편집 가운데 판 입력으로 읽는 것.
// deleteWordBackward는 남겨 둔 낱말을 단어째 지운다(macOS 하드웨어 키보드의 Option+Backspace 등).
// 입력란이 비어 있으면 Backspace keydown을 막으므로 컴퓨터 키보드에서는 오지 않는다.
const TEXT_EDITS = new Set([
  'insertText',
  'insertReplacementText',
  'deleteContentBackward',
  'deleteWordBackward',
])

export interface InputAdapterOptions {
  /**
   * Enter가 눌릴 때마다 물어, 참이면 그 Enter를 줄바꿈 확정 입력으로 바꾸고 기본 동작을 막는다.
   * 눌린 채 반복되는 Enter는 묻지 않고, 판 입력으로 바꾸지 않는다.
   * 뒤에 듣는 처리기는 defaultPrevented로 이미 판 입력이 된 Enter임을 안다.
   * 줄바꿈을 치지 않는 글(한국어와 영어)에서는 주지 않는다.
   */
  readonly takesEnter?: () => boolean
}

/** 붙인 입력 어댑터. 함수로 부르면 입력란에서 뗀다. */
export interface AttachedInputAdapter {
  (): void
  /**
   * 판을 다시 시작할 때 부른다. 입력란에 남겨 둔 낱말(iOS 한국어 화면 키보드)을 판에 알리지 않고 버리고
   * 입력란을 비운다. 그러지 않으면 다음 키에 그 낱말이 새 판의 첫 글자로 확정된다.
   * 컴퓨터 키보드의 조합 중 글자는 OS 입력기의 것이므로 건드리지 않는다.
   */
  reset(): void
}

/** 입력란에 어댑터를 붙인다. */
export function attachInputAdapter(
  input: HTMLInputElement,
  emitInput: (event: AttemptInput) => void,
  { takesEnter }: InputAdapterOptions = {},
): AttachedInputAdapter {
  // 마지막 keydown 때 Caps Lock이 켜져 있었는지. 브라우저는 키 이벤트로 Caps Lock 상태를 알려 준다.
  let capsLock = false
  // 판 쪽에 마지막으로 알린 Caps Lock 상태
  let reportedCapsLock = false

  // 판 쪽에는 Caps Lock이 켜져 있을 때와 꺼진 직후에만 그 상태를 붙여 알린다. 그 밖에는 바뀐 것이 없다.
  function emit(event: AttemptInput) {
    const report = capsLock || reportedCapsLock
    reportedCapsLock = capsLock
    emitInput(report ? { ...event, capsLock } : event)
  }

  let composing = false
  let composingText = ''
  // 조합 이벤트 없이 합치는 키보드(iOS 한국어)가 고치고 있는, 입력란에 남겨 둔 낱말은 confirmedInWord + held다.
  // confirmedInWord는 판 쪽에 확정으로 알린 글자들, held는 조합 중 글자로 알린 마지막 한글 글자다.
  // 컴퓨터 키보드에서는 둘 다 늘 비어 있다.
  let confirmedInWord = ''
  let held = ''
  // 키보드가 입력란을 다 지웠는지. 같은 키로 바꾼 글을 바로 넣을 수 있으므로(ㅎ → 하, 자으 → 장)
  // 다음 keydown까지는 빈 입력란에 들어온 음절도 이 방법으로 읽는다.
  let wordTakenBack = false
  // 마지막 키를 Cmd, Ctrl, Alt와 함께 눌렀는지. 그 키에서 시작된 글자는 판 입력으로 받지 않는다.
  let modifiedKey = false
  // 지금 조합이 수정자 키에서 시작됐는지(Option+e 다음 e의 'é'처럼). 그런 조합은 끝까지 버린다.
  let ignoringComposition = false

  /** 남겨 둔 낱말을 내려놓는다. 조합 중 글자는 확정하고 입력란을 비운다. 키보드는 새 낱말을 시작한다. */
  function releaseWord() {
    if (held !== '') emit({ type: 'confirm', text: held })
    dropWord()
  }

  /** 남겨 둔 낱말을 판에 알리지 않고 버린다. 입력란에 낱말이 있었으면 비운다. */
  function dropWord() {
    if (confirmedInWord !== '' || held !== '') input.value = ''
    confirmedInWord = ''
    held = ''
    wordTakenBack = false
  }

  /**
   * 조합 밖의 편집으로 바뀐 입력란의 글을 판 입력으로 바꾼다. 입력란에는 남겨 둔 낱말만 있었다.
   * 남은 확정 글자 뒤가 바뀐 부분이다. 사라진 확정 글자는 지우고, 바뀐 부분의 마지막 글자가 키보드가
   * 아직 바꿀 수 있는 한글이면 조합 중 글자로, 그 앞은 확정한다. 낱말이 끝나면(공백, 문장부호, 영어)
   * 모두 확정하고 입력란을 비운다. 남긴 낱말이 없을 때 들어온 한글 음절('가')은 조합 없이 확정된 글자다.
   */
  function readEdit() {
    const before = Array.from(confirmedInWord + held)
    const now = Array.from(input.value)
    let same = 0
    while (same < before.length && same < now.length && before[same] === now[same]) same++
    const kept = Math.min(same, Array.from(confirmedInWord).length)
    const removed = Array.from(confirmedInWord).length - kept
    const changed = now.slice(kept)
    const last = changed.at(-1)
    const inWord = before.length > 0 || wordTakenBack || (last !== undefined && isJamo(last))
    const ends = last !== undefined && !(isHangul(last) && inWord)
    const tail = last === undefined || ends ? '' : changed.pop()!
    const done = changed.join('')

    // 판은 조합 중이 아닐 때 확정된 글자를 지운다.
    if (removed > 0 && held !== '') emit({ type: 'compose', text: '' })
    for (let i = 0; i < removed; i++) emit({ type: 'delete' })
    if (done !== '') emit({ type: 'confirm', text: done })
    // 지우거나 확정하면 판 쪽의 조합 중 글자가 없어지므로 남긴 글자를 다시 알린다.
    const composingCleared = done !== '' || (removed > 0 && held !== '')
    if (composingCleared ? tail !== '' : tail !== held) emit({ type: 'compose', text: tail })

    wordTakenBack = before.length > 0 && now.length === 0
    if (ends) {
      confirmedInWord = ''
      held = ''
      input.value = ''
    } else {
      confirmedInWord = now.slice(0, now.length - (tail === '' ? 0 : 1)).join('')
      held = tail
    }
  }

  function onKeyDown(event: KeyboardEvent) {
    wordTakenBack = false
    modifiedKey = event.metaKey || event.ctrlKey || event.altKey
    capsLock = event.getModifierState('CapsLock')
    // 조합 중 Backspace는 OS 입력기가 조합 중 글자를 지운다. Safari는 조합 중 keydown을 keyCode 229로 알린다.
    const imeHandles = composing || event.isComposing || event.keyCode === 229
    // 입력란에 남겨 둔 낱말은 화면 키보드가 지운다(한 → 하). 다 지운 뒤에는 확정된 글자를 앱이 지운다.
    const keyboardHandles = input.value !== ''
    if (event.key === 'Backspace' && !event.metaKey && !imeHandles && !keyboardHandles) {
      // 입력란에는 확정된 글자가 없으므로 확정된 글자는 앱이 지운다.
      // 단어 지우기는 macOS의 Option+Backspace와 Windows의 Ctrl+Backspace다.
      event.preventDefault()
      emit({ type: event.altKey || event.ctrlKey ? 'deleteWord' : 'delete' })
    } else if (
      event.key === 'Enter' &&
      // 줄바꿈은 한 번 눌러 하나만 친다. 결과 화면이나 다시 시작의 Enter를 누른 채 있어도
      // 그 반복이 새 판의 입력이 되지 않고, 한 번 누른 Enter로 판이 끝까지 가지도 않는다.
      !event.repeat &&
      !modifiedKey &&
      !imeHandles &&
      takesEnter?.()
    ) {
      event.preventDefault()
      releaseWord()
      emit({ type: 'confirm', text: '\n' })
    }
    // 그 밖의 키는 막지 않고 브라우저에 넘긴다.
  }

  function onCompositionStart() {
    // 남겨 둔 낱말 뒤에서 조합이 시작되면 그 낱말은 더 바뀌지 않는다. 입력란은 조합이 끝날 때 비운다.
    if (held !== '') emit({ type: 'confirm', text: held })
    confirmedInWord = ''
    held = ''
    wordTakenBack = false
    composing = true
    composingText = ''
    ignoringComposition = modifiedKey
  }

  function onCompositionUpdate(event: CompositionEvent) {
    // Chrome은 확정 직전에 확정 글자로 한 번 더 알린다. 같은 글자면 넘기고, 도깨비불이 풀려
    // 글자가 바뀌면(한 → 하) 그대로 알린다. 곧바로 같은 글자가 확정되므로 판 상태는 Safari와 같다.
    if (ignoringComposition || event.data === composingText) return
    composingText = event.data
    emit({ type: 'compose', text: composingText })
  }

  function onCompositionEnd(event: CompositionEvent) {
    composing = false
    composingText = ''
    if (event.data && !ignoringComposition) emit({ type: 'confirm', text: event.data })
    ignoringComposition = false
    input.value = ''
  }

  function onInput(event: Event) {
    // 조합 중 글자는 compositionupdate로 알 수 있다.
    if (composing) return
    const { inputType } = event as InputEvent
    // 수정자 키로 만든 글자는 받지 않는다.
    if (TEXT_EDITS.has(inputType) && !(modifiedKey && inputType === 'insertText')) {
      readEdit()
      return
    }
    // 그 밖에 조합 밖에서 바뀐 글은 이미 알린 글자이거나(Safari는 compositionend 뒤에 확정 글자를
    // 다시 넣는다) 판과 상관없는 편집이다. 입력란에는 조합 중 글자나 남겨 둔 낱말만 둔다.
    input.value = confirmedInWord + held
  }

  // 연습용 입력란에서는 붙여넣기를 막는다. 끌어다 놓기와 macOS의 Ctrl+Y(insertFromYank)처럼
  // paste 이벤트 없이 글을 넣는 길도 함께 막는다.
  function blockPaste(event: Event) {
    event.preventDefault()
  }

  function onBeforeInput(event: Event) {
    const { inputType } = event as InputEvent
    if (inputType.startsWith('insertFrom') && inputType !== 'insertFromComposition') {
      event.preventDefault()
    }
  }

  const listeners = [
    ['paste', blockPaste],
    ['drop', blockPaste],
    ['keydown', onKeyDown],
    ['beforeinput', onBeforeInput],
    ['compositionstart', onCompositionStart],
    ['compositionupdate', onCompositionUpdate],
    ['compositionend', onCompositionEnd],
    ['input', onInput],
    // 초점이 빠지면 브라우저가 조합 중 글자를 확정하듯 남겨 둔 글자도 확정한다.
    ['blur', releaseWord],
  ] as const
  for (const [type, listener] of listeners) input.addEventListener(type, listener as EventListener)
  function detach() {
    for (const [type, listener] of listeners) {
      input.removeEventListener(type, listener as EventListener)
    }
  }
  return Object.assign(detach, { reset: dropWord })
}
