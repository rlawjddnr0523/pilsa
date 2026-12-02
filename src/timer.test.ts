import { describe, expect, test } from 'vitest'
import { checkIdle, initialTimer, pause, recordInput, resume, stop, typingMs } from './timer'

describe('타이머 시작', () => {
  test('입력이 없으면 시간이 흐르지 않는다', () => {
    expect(typingMs(initialTimer, 10_000)).toBe(0)
  })

  test('첫 입력에서 시작해 그 뒤로 흐른 시간을 잰다', () => {
    const timer = recordInput(initialTimer, 1_000)

    expect(typingMs(timer, 3_500)).toBe(2_500)
  })
})

describe('무입력 일시정지', () => {
  test('5초 동안 입력이 없으면 일시정지되고, 그 5초는 실제로 친 시간에서 빠진다', () => {
    let timer = recordInput(initialTimer, 0)
    timer = recordInput(timer, 2_000)
    timer = checkIdle(timer, 7_000)

    expect(timer.pause?.reason).toBe('idle')
    expect(typingMs(timer, 20_000)).toBe(2_000)
  })

  test('5초가 안 되는 쉼은 실제로 친 시간에 들어간다', () => {
    let timer = recordInput(initialTimer, 0)
    timer = checkIdle(timer, 4_999)

    expect(timer.pause).toBeNull()
    expect(typingMs(timer, 4_999)).toBe(4_999)
  })

  test('무입력 일시정지를 아직 확인하지 않았어도 5초를 넘긴 쉼은 빠진다', () => {
    const timer = recordInput(initialTimer, 0)

    expect(typingMs(timer, 30_000)).toBe(0)
  })

  test('일시정지 뒤 다시 입력하면 이어서 잰다', () => {
    let timer = recordInput(initialTimer, 0)
    timer = recordInput(timer, 1_000)
    timer = checkIdle(timer, 6_000)
    timer = recordInput(timer, 60_000)

    expect(timer.pause).toBeNull()
    expect(typingMs(timer, 61_000)).toBe(2_000)
  })

  test('시작 전에는 무입력 일시정지가 없다', () => {
    expect(checkIdle(initialTimer, 60_000).pause).toBeNull()
  })
})

describe('Esc와 포커스 잃음', () => {
  test('일시정지한 때부터 이어 할 때까지는 실제로 친 시간에서 빠진다', () => {
    let timer = recordInput(initialTimer, 0)
    timer = pause(timer, 'menu', 1_000)
    timer = resume(timer, 30_000)

    expect(timer.pause).toBeNull()
    expect(typingMs(timer, 31_000)).toBe(2_000)
  })

  test('이어 한 뒤 바로 무입력 일시정지가 되지 않는다', () => {
    let timer = recordInput(initialTimer, 0)
    timer = pause(timer, 'blur', 1_000)
    timer = resume(timer, 30_000)

    expect(checkIdle(timer, 34_000).pause).toBeNull()
  })

  test('무입력으로 멈춘 뒤 Esc를 누르면 메뉴로 바뀌고, 멈춘 시각은 그대로다', () => {
    let timer = recordInput(initialTimer, 0)
    timer = checkIdle(timer, 5_000)
    timer = pause(timer, 'menu', 9_000)

    expect(timer.pause).toEqual({ reason: 'menu', since: 0 })
  })

  test('5초 넘게 쉰 뒤 Esc를 누르면 마지막 입력 때부터 멈춘 것으로 본다', () => {
    let timer = recordInput(initialTimer, 0)
    timer = pause(timer, 'menu', 9_000)

    expect(timer.pause).toEqual({ reason: 'menu', since: 0 })
  })

  test('메뉴가 열린 채 포커스를 잃어도 메뉴는 닫히지 않는다', () => {
    let timer = recordInput(initialTimer, 0)
    timer = pause(timer, 'menu', 1_000)
    timer = pause(timer, 'blur', 2_000)

    expect(timer.pause).toEqual({ reason: 'menu', since: 1_000 })
  })

  test('시작 전에도 일시정지할 수 있고, 시간은 흐르지 않는다', () => {
    let timer = pause(initialTimer, 'blur', 1_000)
    expect(timer.pause?.reason).toBe('blur')
    timer = resume(timer, 5_000)
    timer = recordInput(timer, 6_000)

    expect(typingMs(timer, 7_000)).toBe(1_000)
  })

  test('Esc나 포커스 잃음으로 멈춘 뒤 늦게 확정된 입력은 일시정지를 풀지 않는다', () => {
    for (const reason of ['menu', 'blur'] as const) {
      let timer = recordInput(initialTimer, 0)
      timer = pause(timer, reason, 1_000)
      timer = recordInput(timer, 1_100)

      expect(timer.pause).toEqual({ reason, since: 1_000 })
      expect(typingMs(timer, 10_000)).toBe(1_000)
    }
  })

  test('시작 전에 멈춘 뒤 늦게 확정된 입력은 판을 시작하되 시간은 이어 할 때부터 잰다', () => {
    let timer = pause(initialTimer, 'menu', 1_000)
    timer = recordInput(timer, 1_100)

    expect(timer.pause?.reason).toBe('menu')
    expect(typingMs(timer, 9_000)).toBe(0)

    timer = resume(timer, 10_000)

    expect(typingMs(timer, 12_000)).toBe(2_000)
  })
})

describe('판이 끝나거나 그만둘 때', () => {
  test('판이 끝나면 시간이 더 흐르지 않고 일시정지도 되지 않는다', () => {
    let timer = recordInput(initialTimer, 0)
    timer = stop(timer, 3_000)

    expect(typingMs(timer, 60_000)).toBe(3_000)
    expect(pause(timer, 'menu', 4_000).pause).toBeNull()
  })

  test('일시정지 중에 그만두면 일시정지한 때까지만 잰다', () => {
    let timer = recordInput(initialTimer, 0)
    timer = pause(timer, 'menu', 2_000)
    timer = stop(timer, 9_000)

    expect(typingMs(timer, 60_000)).toBe(2_000)
  })
})
