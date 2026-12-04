// 입력 어댑터: 숨긴 입력란에 들어오는 브라우저 이벤트를 브라우저와 상관없는 입력(AttemptInput)으로 바꾼다.
// 브라우저마다 다른 조합 이벤트 순서는 여기서만 다룬다. ADR-0001 참고.

import type { AttemptInput } from './attempt'

export interface InputAdapterOptions {
  /**
   * Enter가 눌릴 때마다 물어, 참이면 그 Enter를 줄바꿈 확정 입력으로 바꾸고 기본 동작을 막는다.
   * 눌린 채 반복되는 Enter는 묻지 않고, 판 입력으로 바꾸지 않는다.
   * 뒤에 듣는 처리기는 defaultPrevented로 이미 판 입력이 된 Enter임을 안다.
   * 줄바꿈을 치지 않는 글(한국어와 영어)에서는 주지 않는다.
   */
  readonly takesEnter?: () => boolean
}

/** 입력란에 어댑터를 붙인다. 돌려받은 함수를 부르면 뗀다. */
export function attachInputAdapter(
  input: HTMLInputElement,
  emitInput: (event: AttemptInput) => void,
  { takesEnter }: InputAdapterOptions = {},
): () => void {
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
  // 마지막 키를 Cmd, Ctrl, Alt와 함께 눌렀는지. 그 키에서 시작된 글자는 판 입력으로 받지 않는다.
  let modifiedKey = false
  // 지금 조합이 수정자 키에서 시작됐는지(Option+e 다음 e의 'é'처럼). 그런 조합은 끝까지 버린다.
  let ignoringComposition = false

  function onKeyDown(event: KeyboardEvent) {
    modifiedKey = event.metaKey || event.ctrlKey || event.altKey
    capsLock = event.getModifierState('CapsLock')
    // 조합 중 Backspace는 OS 입력기가 조합 중 글자를 지운다. Safari는 조합 중 keydown을 keyCode 229로 알린다.
    const imeHandles = composing || event.isComposing || event.keyCode === 229
    if (event.key === 'Backspace' && !event.metaKey && !imeHandles) {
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
      emit({ type: 'confirm', text: '\n' })
    }
    // 그 밖의 키는 막지 않고 브라우저에 넘긴다.
  }

  function onCompositionStart() {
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
    const { inputType, data } = event as InputEvent
    if (inputType === 'insertText' && data && !modifiedKey) emit({ type: 'confirm', text: data })
    // 조합 밖에서 바뀐 글은 이미 알린 글자이거나(Safari는 compositionend 뒤에 확정 글자를 다시 넣는다)
    // 판과 상관없는 편집이다. 입력란에는 조합 중 글자만 둔다.
    input.value = ''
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
  ] as const
  for (const [type, listener] of listeners) input.addEventListener(type, listener as EventListener)
  return () => {
    for (const [type, listener] of listeners) {
      input.removeEventListener(type, listener as EventListener)
    }
  }
}
