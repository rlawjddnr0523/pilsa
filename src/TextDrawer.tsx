import { useEffect, useId, useRef, type KeyboardEvent, type ReactNode } from 'react'
import { useCoarsePointer } from './pointer'
import './TextDrawer.css'

/**
 * 오른쪽에서 열려 연습 글 위를 덮는 글 목록 서랍.
 * 덮개와 서랍 칸 모두 이 대화상자 요소 안에 있어, 연습 글은 서랍 안의 키와 클릭을 연습 글의 것으로 받지 않는다.
 * 열리면 초점을 서랍 안의 첫 조작으로 옮기고, 열려 있는 동안 Tab은 서랍 안에서만 돈다.
 * ↑↓는 줄(data-drawer-row를 붙인 곳: 언어 탭 줄, C/Java 줄, 아무 글이나 시작, 글 카드) 사이를 한 칸씩 옮기고
 * 끝에서 멈춘다. 줄 안의 ←→는 그 줄이 맡는다. 서랍 안 버튼의 Enter는 그 버튼을 누른다.
 * 서랍 아래의 키 안내는 손가락 화면(`pointer: coarse`)에서 숨긴다.
 * Esc, 덮개 누르기, 닫기 버튼은 onClose를 부른다. 닫힌 뒤 초점을 어디로 보낼지는 부르는 쪽이 정한다.
 */
export function TextDrawer({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  const headingId = useId()
  const panelRef = useRef<HTMLDivElement>(null)
  const bodyRef = useRef<HTMLDivElement>(null)
  const coarse = useCoarsePointer()

  useEffect(() => {
    const [first] = tabbablesIn(bodyRef.current!)
    ;(first ?? panelRef.current!).focus()
  }, [])

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      onClose()
    } else if (event.key === 'Tab') {
      trapTab(event, panelRef.current!)
    } else if (hasAnyModifier(event)) {
      return
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      // 라디오(C/Java)의 ↑↓ 기본 동작은 고른 언어를 바꾸므로 막는다. ↑↓는 줄만 옮긴다.
      event.preventDefault()
      moveRow(panelRef.current!, event.key === 'ArrowDown' ? 1 : -1)
    } else if (event.key === 'Enter' && event.target instanceof HTMLButtonElement) {
      // 브라우저마다 다른 Enter 처리 대신 직접 누른다. 눌린 채 반복되는 Enter는 다시 누르지 않는다.
      event.preventDefault()
      if (!event.repeat) event.target.click()
    }
  }

  return (
    <dialog open className="text-drawer-layer" aria-labelledby={headingId} onKeyDown={onKeyDown}>
      <div className="text-drawer-backdrop" data-testid="text-drawer-backdrop" onClick={onClose} />
      <div ref={panelRef} className="text-drawer" tabIndex={-1}>
        <div className="text-drawer-header">
          <h2 id={headingId}>글 목록</h2>
          <button type="button" className="text-drawer-close" aria-label="닫기" onClick={onClose}>
            <CloseIcon />
          </button>
        </div>
        <div ref={bodyRef} className="text-drawer-body">
          {children}
        </div>
        {!coarse && (
          <p className="text-drawer-guide">
            <kbd aria-label="왼쪽">←</kbd>
            <kbd aria-label="오른쪽">→</kbd> 언어 · <kbd aria-label="위">↑</kbd>
            <kbd aria-label="아래">↓</kbd> 고르기 · <kbd>Enter</kbd> 시작
          </p>
        )}
      </div>
    </dialog>
  )
}

/** Cmd, Ctrl, Alt, Shift와 함께 누른 키인지. 그런 화살표와 Enter는 서랍이 받지 않는다. */
function hasAnyModifier(event: KeyboardEvent): boolean {
  return event.metaKey || event.ctrlKey || event.altKey || event.shiftKey
}

/**
 * 초점을 위(-1)나 아래(1) 줄로 옮긴다. 줄 밖(닫기 버튼, 서랍 칸)에서는 ↓가 첫 줄로 간다.
 * 끝에서는 멈춘다. 줄이 여러 조작을 담으면(탭 줄, C/Java 줄) 그 줄에서 Tab으로 가는 하나에 초점을 둔다.
 */
function moveRow(panel: HTMLElement, step: 1 | -1) {
  const rows = Array.from(panel.querySelectorAll<HTMLElement>('[data-drawer-row]'))
  const current = document.activeElement?.closest<HTMLElement>('[data-drawer-row]')
  const index = current ? rows.indexOf(current) : -1
  const next = index === -1 ? (step === 1 ? rows[0] : undefined) : rows[index + step]
  if (next === undefined) return
  ;(next.matches('button') ? next : tabbablesIn(next)[0])?.focus()
}

/** Tab으로 갈 수 있는 곳. 라디오 묶음은 골라진 것 하나만 Tab으로 간다. */
function tabbablesIn(root: HTMLElement): HTMLElement[] {
  const candidates = root.querySelectorAll<HTMLElement>(
    'button:not([disabled]), input:not([disabled]), a[href], [tabindex]',
  )
  return Array.from(candidates).filter((element) => {
    if (element.tabIndex < 0) return false
    if (element instanceof HTMLInputElement && element.type === 'radio') return element.checked
    return true
  })
}

/** 서랍의 처음과 끝에서 Tab이 서랍 밖으로 나가지 않고 반대쪽 끝으로 돌게 한다. */
function trapTab(event: KeyboardEvent, panel: HTMLElement) {
  const tabbables = tabbablesIn(panel)
  const first = tabbables[0]
  const last = tabbables.at(-1)
  if (first === undefined || last === undefined) {
    event.preventDefault()
    return
  }
  const active = document.activeElement
  const outside = !panel.contains(active)
  if (event.shiftKey && (active === first || active === panel || outside)) {
    event.preventDefault()
    last.focus()
  } else if (!event.shiftKey && (active === last || outside)) {
    event.preventDefault()
    first.focus()
  }
}

/** 닫기 버튼의 X 아이콘. 버튼의 이름은 aria-label이 맡는다. */
function CloseIcon() {
  return (
    <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true" focusable="false">
      <path
        d="M5 5l10 10M15 5L5 15"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  )
}
