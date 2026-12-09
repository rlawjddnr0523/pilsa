import type { ReactNode } from 'react'
import type { AttemptResult } from './attempt'
import { formatPercent, formatTypingTime } from './metric-format'
import './StatusBar.css'

/**
 * 글 틀 아래쪽에 붙어 치는 동안의 누적 평균 타수, 정확도, 실제로 친 시간, 진행률을 작게 보여 주는 줄.
 * showsPauseKey이면 오른쪽에 Esc 일시정지 안내를 둔다. 손가락 화면은 안내 대신 actions(버튼 줄)를 둔다.
 */
export function StatusBar({
  result,
  showsPauseKey,
  actions,
  progress,
}: {
  result: AttemptResult
  /** 원문 전체 글자 가운데 커서 앞 글자의 비율을 내린 정수 퍼센트(0~100) */
  progress: number
  showsPauseKey: boolean
  actions?: ReactNode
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
      <span className="status-bar-progress">
        진행 <span className="status-bar-progress-value">{progress}%</span>
      </span>
      {showsPauseKey && (
        <span className="status-bar-key">
          <kbd>Esc</kbd> <span>일시정지</span>
        </span>
      )}
      {actions}
    </section>
  )
}
