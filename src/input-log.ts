// 입력 진단 기록: 입력란에 들어오는 키, 입력, 조합 이벤트를 화면에 한 줄씩 보여 준다.
// 화면 키보드(iOS 등)가 보내는 이벤트 순서를 실제 기기에서 확인하는 데 쓴다.
// 개발 서버에서 `?inputlog`를 붙여 열 때만 켠다(main.tsx). 운영 빌드에는 들어가지 않는다.

const EVENT_TYPES = [
  'keydown',
  'keyup',
  'beforeinput',
  'input',
  'compositionstart',
  'compositionupdate',
  'compositionend',
] as const

// 화면에 남길 줄 수. 새 줄이 위에 온다.
const MAX_LINES = 60

/** 문자열을 따옴표로 감싸 보여 준다. 공백과 빈 문자열도 눈에 띈다. */
function quote(text: string | null | undefined): string {
  return text === null || text === undefined ? '-' : JSON.stringify(text)
}

/**
 * 이벤트 하나를 한 줄로 적는다. valueBefore는 이벤트가 입력란에 닿았을 때의 글이고,
 * valueAfter는 앱(입력 어댑터)이 처리한 뒤의 글이다.
 */
export function describeInputEvent(event: Event, valueBefore: string, valueAfter: string): string {
  const parts: string[] = [event.type]
  if (event instanceof KeyboardEvent) {
    parts.push(`key=${quote(event.key)}`, `code=${event.keyCode}`)
    if (event.repeat) parts.push('repeat')
  } else if (event instanceof InputEvent) {
    parts.push(event.inputType || '-', `data=${quote(event.data)}`)
  } else if (event instanceof CompositionEvent) {
    parts.push(`data=${quote(event.data)}`)
  }
  if ('isComposing' in event && event.isComposing) parts.push('isComposing')
  if (event.defaultPrevented) parts.push('막음')
  parts.push(
    valueBefore === valueAfter
      ? `v=${quote(valueBefore)}`
      : `v=${quote(valueBefore)}→${quote(valueAfter)}`,
  )
  return parts.join(' ')
}

/**
 * 문서의 입력란 이벤트를 기록 칸에 보여 주기 시작한다. 돌려받은 함수를 부르면 멈춘다.
 * 기록 칸은 보이는 화면의 맨 아래(화면 키보드 바로 위)에 둔다. 위쪽의 연습 글을 가리지 않아
 * 사진 한 장에 이벤트와 판 상태가 함께 찍힌다.
 */
export function startInputLog(doc: Document = document): () => void {
  const panel = doc.createElement('pre')
  panel.setAttribute('aria-hidden', 'true')
  Object.assign(panel.style, {
    position: 'fixed',
    bottom: '0',
    left: '0',
    right: '0',
    zIndex: '2147483647',
    maxHeight: '28vh',
    overflow: 'hidden',
    margin: '0',
    padding: '4px 6px',
    font: '10px/1.3 ui-monospace, Menlo, monospace',
    whiteSpace: 'pre-wrap',
    wordBreak: 'break-all',
    color: '#fff',
    background: 'rgba(0, 0, 0, 0.78)',
    pointerEvents: 'none',
  })
  doc.body.append(panel)

  // iOS에서는 화면 키보드가 떠도 fixed 요소의 기준이 줄지 않는다. 보이는 영역(visualViewport)의
  // 아래 끝에 맞춰 키보드 바로 위로 올린다.
  const view = doc.defaultView?.visualViewport
  function placeAboveKeyboard() {
    if (!view) return
    const hidden = doc.documentElement.clientHeight - (view.offsetTop + view.height)
    panel.style.bottom = `${Math.max(0, hidden)}px`
  }
  view?.addEventListener('resize', placeAboveKeyboard)
  view?.addEventListener('scroll', placeAboveKeyboard)

  const lines: string[] = []
  const startedAt = performance.now()
  // 이벤트가 입력란에 닿았을 때의 글. 앱이 처리한 뒤의 글과 함께 적는다.
  const valuesBefore = new WeakMap<Event, string>()

  function onCapture(event: Event) {
    if (event.target instanceof HTMLInputElement) valuesBefore.set(event, event.target.value)
  }

  function onBubble(event: Event) {
    const target = event.target
    if (!(target instanceof HTMLInputElement)) return
    const before = valuesBefore.get(event) ?? target.value
    const ms = Math.round(performance.now() - startedAt)
    lines.unshift(`${ms} ${describeInputEvent(event, before, target.value)}`)
    lines.length = Math.min(lines.length, MAX_LINES)
    panel.textContent = lines.join('\n')
    placeAboveKeyboard()
  }

  // 붙잡기 단계에서 처리 전 글을 읽고, 문서까지 올라온 단계에서 적는다. 입력란에 붙은 처리기(입력 어댑터)는
  // 이미 돌았으므로 그 '막음'과 바뀐 글은 보인다. 문서에 붙은 처리기(연습 화면의 Tab, 메뉴의 Enter 등)는
  // 붙인 순서에 따라 이 기록 뒤에 돌 수 있어, 그런 처리기가 막은 키는 '막음'이 빠질 수 있다.
  for (const type of EVENT_TYPES) {
    doc.addEventListener(type, onCapture, true)
    doc.addEventListener(type, onBubble)
  }
  return () => {
    for (const type of EVENT_TYPES) {
      doc.removeEventListener(type, onCapture, true)
      doc.removeEventListener(type, onBubble)
    }
    view?.removeEventListener('resize', placeAboveKeyboard)
    view?.removeEventListener('scroll', placeAboveKeyboard)
    panel.remove()
  }
}
