// 시계: 화면이 시각을 읽고 주기적으로 다시 그리는 길. 테스트에서는 고정한 시계로 바꿔 끼운다.

export interface Clock {
  /** 지금 시각(ms) */
  now(): number
  /** ms마다 fn을 부른다. 돌려받은 함수를 부르면 멈춘다. */
  every(ms: number, fn: () => void): () => void
}

export const systemClock: Clock = {
  now: () => Date.now(),
  every: (ms, fn) => {
    const id = setInterval(fn, ms)
    return () => clearInterval(id)
  },
}
