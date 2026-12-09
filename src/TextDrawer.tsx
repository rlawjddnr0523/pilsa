import { useEffect, useId, useRef, type KeyboardEvent, type ReactNode } from 'react'
import './TextDrawer.css'

/**
 * 오른쪽에서 열려 연습 글 위를 덮는 글 목록 서랍.
 * 덮개와 서랍 판 모두 이 대화상자 요소 안에 있어, 판은 서랍 안의 키와 클릭을 판의 것으로 받지 않는다.
 * 열리면 초점을 서랍 안의 첫 조작으로 옮기고, 열려 있는 동안 Tab은 서랍 안에서만 돈다.
 * Esc, 덮개 누르기, 닫기 버튼은 onClose를 부른다. 닫힌 뒤 초점을 어디로 보낼지는 부르는 쪽이 정한다.
 */
export function TextDrawer({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  const headingId = useId()
  const panelRef = useRef<HTMLDivElement>(null)
  const bodyRef = useRef<HTMLDivElement>(null)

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
      </div>
    </dialog>
  )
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
