import { useLayoutEffect, useRef } from 'react'
import './Cursor.css'

/** 줄이 바뀐 뒤 커서가 글자를 따라가는 시간(ms). 줄 글자 크기 전환(0.15초)이 이보다 길게 돌면 끝날 때까지 따라간다. */
const FOLLOW_MS = 200

/** 줄 글자 크기 전환이 끝나지 않아도 따라가기를 멈추는 시간(ms) */
const FOLLOW_LIMIT_MS = 1_000

interface CursorProps {
  /** 커서를 띄우는 원문 영역. 지금 칠 글자(`data-cursor`)를 이 안에서 찾는다. */
  readonly sourceRef: React.RefObject<HTMLElement | null>
  /** 조합 중 글자가 있는지. 있으면 커서는 그 글자 뒤에 붙는다. */
  readonly afterComposing: boolean
  /** 깜빡이는지. 치는 동안과 판이 끝난 뒤에는 깜빡이지 않는다. */
  readonly blinking: boolean
}

/** 커서가 그려질 자리. 원문 영역의 왼쪽 위에서 잰 값(px)이다. */
interface Spot {
  readonly x: number
  readonly y: number
  readonly height: number
}

/**
 * 원문 위에 따로 띄운 커서 막대. 판 상태의 커서 위치(지금 칠 글자)는 글자의 `data-cursor`가 갖고,
 * 이 막대는 그 글자의 화면 위치를 재서 따라간다.
 * 같은 줄 안에서는 CSS 전환으로 미끄러지고, 줄이 바뀌면(세로 위치가 다르면) 바로 옮긴다.
 * 줄이 바뀌면 한국어·영어 글의 커서 줄 글자 크기가 잠시 바뀌므로, 그동안은 매 프레임 다시 재서 글자에 맞춘다.
 * 지금 칠 글자가 없으면(다 친 판) 보이지 않는다.
 */
export function Cursor({ sourceRef, afterComposing, blinking }: CursorProps) {
  const cursorRef = useRef<HTMLSpanElement>(null)
  const lastRef = useRef<Spot | null>(null)
  const followRef = useRef(0)
  // 따라가는 중에 조합 상태가 바뀔 수 있으므로 매 프레임 지금 값을 읽는다.
  const afterRef = useRef(afterComposing)

  // 화면을 그릴 때마다 지금 칠 글자를 다시 잰다. 창 크기, 글꼴, 줄 나눔이 바뀌어도 다시 그려지므로 따라간다.
  useLayoutEffect(() => {
    afterRef.current = afterComposing
    const cursor = cursorRef.current!
    const spot = measure(sourceRef.current, afterComposing)
    if (spot === null) {
      cursor.hidden = true
      lastRef.current = null
      return
    }
    cursor.hidden = false
    const last = lastRef.current
    if (last !== null && last.x === spot.x && last.y === spot.y && last.height === spot.height) return
    lastRef.current = spot
    if (last !== null && last.y === spot.y) {
      place(cursor, spot)
      return
    }
    // 처음 그리거나 줄이 바뀌었다. 미끄러지지 않고 바로 옮긴 뒤, 줄 글자 크기 전환이 끝날 때까지 따라간다.
    jump(cursor, spot)
    cancelAnimationFrame(followRef.current)
    const startedAt = performance.now()
    const follow = () => {
      const source = sourceRef.current
      const next = measure(source, afterRef.current)
      if (next === null) return
      jump(cursor, next)
      lastRef.current = next
      const elapsed = performance.now() - startedAt
      if (elapsed < FOLLOW_MS || (elapsed < FOLLOW_LIMIT_MS && linesResizing(source!))) {
        followRef.current = requestAnimationFrame(follow)
      }
    }
    followRef.current = requestAnimationFrame(follow)
  })

  useLayoutEffect(() => () => cancelAnimationFrame(followRef.current), [])

  return (
    <span
      ref={cursorRef}
      className="cursor"
      aria-hidden="true"
      data-after={afterComposing ? '' : undefined}
      data-blink={blinking ? '' : undefined}
    />
  )
}

/** 지금 칠 글자의 화면 위치로 커서 자리를 잰다. 조합 중이면 그 글자의 오른쪽 끝, 아니면 왼쪽 끝이다. */
function measure(source: HTMLElement | null, afterComposing: boolean): Spot | null {
  const target = source?.querySelector<HTMLElement>('.char[data-cursor]')
  if (!source || !target) return null
  const origin = source.getBoundingClientRect()
  const rect = target.getBoundingClientRect()
  return {
    x: (afterComposing ? rect.right : rect.left) - origin.left,
    y: rect.top - origin.top,
    height: rect.height,
  }
}

/** 줄 글자 크기 전환이 아직 돌고 있는지. getAnimations가 없는 환경(jsdom)에서는 돌지 않는 것으로 본다. */
function linesResizing(source: HTMLElement): boolean {
  return Array.from(source.querySelectorAll('.line')).some(
    (line) => (line.getAnimations?.().length ?? 0) > 0,
  )
}

function place(cursor: HTMLElement, { x, y, height }: Spot) {
  cursor.style.transform = `translate(${x}px, ${y}px)`
  cursor.style.height = `${height}px`
}

/** 전환 없이 바로 옮긴다. 스타일을 한 번 읽어 옮긴 자리를 확정한 뒤 전환을 되살린다. */
function jump(cursor: HTMLElement, spot: Spot) {
  cursor.style.transition = 'none'
  place(cursor, spot)
  void cursor.offsetWidth
  cursor.style.transition = ''
}
