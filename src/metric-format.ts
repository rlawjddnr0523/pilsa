// 측정값을 화면에 쓰는 모양. 상태 막대와 결과 화면이 같이 쓴다.

/** 정확도를 백분율로 쓴다. 소수점 아래 한 자리까지 쓴다. */
export const formatPercent = new Intl.NumberFormat('ko-KR', {
  style: 'percent',
  maximumFractionDigits: 1,
}).format

/** 실제로 친 시간을 분:초로 쓴다. */
export function formatTypingTime(ms: number): string {
  const seconds = Math.floor(ms / 1000)
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}
