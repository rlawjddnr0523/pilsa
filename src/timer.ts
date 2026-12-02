// 타이머: 판의 실제로 친 시간을 잰다. 시각(ms)을 받아 새 상태를 돌려주는 순수 모듈이라, 시계를 고정해 테스트할 수 있다.
// 실제로 친 시간은 첫 입력부터 잰 시간에서 일시정지 시간을 뺀 것이다.

/** 이만큼 입력이 없으면 일시정지한다. 이 시간은 실제로 친 시간에서 뺀다. */
export const IDLE_PAUSE_MS = 5_000

/** 일시정지한 까닭. 무엇이든 같은 일시정지이고, Esc('menu')일 때만 메뉴를 연다. */
export type PauseReason = 'idle' | 'menu' | 'blur'

export interface Pause {
  readonly reason: PauseReason
  /** 실제로 친 시간이 멈춘 시각(ms). 무입력 일시정지는 마지막 입력 시각이다. */
  readonly since: number
}

export interface TimerState {
  /** 첫 입력 시각(ms). 아직 입력이 없으면 null이다. */
  readonly startedAt: number | null
  /** 마지막 입력 시각(ms). 이어 한 시각도 여기에 적어 무입력 판단을 새로 시작한다. */
  readonly lastInputAt: number | null
  /** 일시정지 중이면 그 내용, 아니면 null이다. */
  readonly pause: Pause | null
  /** 지금까지 끝난 일시정지 시간의 합(ms) */
  readonly pausedMs: number
  /** 판이 끝나거나 그만둔 시각(ms). 그 뒤로는 시간이 흐르지 않는다. */
  readonly stoppedAt: number | null
}

export const initialTimer: TimerState = {
  startedAt: null,
  lastInputAt: null,
  pause: null,
  pausedMs: 0,
  stoppedAt: null,
}

/**
 * 판 입력이 들어왔다. 첫 입력이면 시작하고, 무입력 일시정지 중이면 이어 한다.
 * Esc나 포커스 잃음으로 멈춘 뒤에 들어온 입력(입력기가 늦게 확정한 조합 중 글자)은 일시정지를 풀지 않는다.
 * 그런 일시정지는 키를 누르거나 클릭하거나 메뉴에서 이어 할 때만 풀린다.
 */
export function recordInput(timer: TimerState, at: number): TimerState {
  if (timer.stoppedAt !== null) return timer
  const { pause } = timer
  if (pause !== null && pause.reason !== 'idle') {
    if (timer.startedAt !== null) return timer
    // 멈춘 동안 시작한 판은 이어 할 때부터 시간이 흐르도록, 멈춘 시각을 시작 시각으로 옮긴다.
    return { ...timer, startedAt: at, lastInputAt: at, pause: { ...pause, since: at } }
  }
  const resumed = resume(timer, at)
  return { ...resumed, startedAt: resumed.startedAt ?? at, lastInputAt: at }
}

/** 마지막 입력 뒤로 5초가 지났으면 마지막 입력 시각부터 일시정지한 것으로 바꾼다. */
export function checkIdle(timer: TimerState, at: number): TimerState {
  if (!isRunning(timer) || timer.lastInputAt === null) return timer
  if (at - timer.lastInputAt < IDLE_PAUSE_MS) return timer
  return { ...timer, pause: { reason: 'idle', since: timer.lastInputAt } }
}

/** 일시정지한다. 이미 멈춰 있으면 멈춘 시각은 그대로 두고, Esc일 때만 메뉴를 연다. */
export function pause(timer: TimerState, reason: PauseReason, at: number): TimerState {
  if (timer.stoppedAt !== null) return timer
  const checked = checkIdle(timer, at)
  if (checked.pause === null) return { ...checked, pause: { reason, since: at } }
  if (reason === 'menu') return { ...checked, pause: { ...checked.pause, reason } }
  return checked
}

/** 일시정지를 풀고 이어 한다. 멈춘 동안의 시간은 실제로 친 시간에서 뺀다. */
export function resume(timer: TimerState, at: number): TimerState {
  if (timer.pause === null || timer.stoppedAt !== null) return timer
  if (timer.startedAt === null) return { ...timer, pause: null }
  return {
    ...timer,
    pause: null,
    pausedMs: timer.pausedMs + (at - timer.pause.since),
    lastInputAt: at,
  }
}

/** 판이 끝나거나 그만뒀다. 일시정지 중이었다면 멈춘 시각까지만 잰다. */
export function stop(timer: TimerState, at: number): TimerState {
  if (timer.stoppedAt !== null) return timer
  const checked = checkIdle(timer, at)
  return { ...checked, stoppedAt: checked.pause?.since ?? at }
}

/** 시각 at까지의 실제로 친 시간(ms) */
export function typingMs(timer: TimerState, at: number): number {
  if (timer.startedAt === null) return 0
  const checked = checkIdle(timer, at)
  const end = checked.stoppedAt ?? checked.pause?.since ?? at
  return end - checked.startedAt! - checked.pausedMs
}

function isRunning(timer: TimerState): boolean {
  return timer.startedAt !== null && timer.pause === null && timer.stoppedAt === null
}
