import type { AttemptResult } from './attempt'
import { formatPercent, formatTypingTime } from './metric-format'
import './StatusBar.css'

/**
 * 연습 판 아래쪽에 붙어 치는 동안의 누적 평균 타수, 정확도, 실제로 친 시간을 작게 보여 주는 줄.
 * showsPauseKey이면 오른쪽에 Esc 일시정지 안내를 둔다.
 */
export function StatusBar({
  result,
  showsPauseKey,
}: {
  result: AttemptResult
  showsPauseKey: boolean
}) {
  return (
    <section className="status-bar" aria-label="상태 막대">
      <dl>
        <div>
          <dt>타수</dt>
          <dd>{Math.round(result.keystrokesPerMinute)}</dd>
        </div>
        <div>
          <dt>정확도</dt>
          <dd>{formatPercent(result.accuracy)}</dd>
        </div>
        <div>
          <dt>시간</dt>
          <dd>{formatTypingTime(result.typingMs)}</dd>
        </div>
      </dl>
      {showsPauseKey && (
        <span className="status-bar-key">
          <kbd>Esc</kbd> <span>일시정지</span>
        </span>
      )}
    </section>
  )
}
