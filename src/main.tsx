import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { readTestEntry } from './test-entry'

// 테스트 전용 시작 통로는 개발 서버(dev)와 E2E 빌드(--mode e2e)에서만 켠다.
// 운영 빌드에서는 이 조건이 false로 굳어 통로 코드가 결과물에서 빠진다.
const testEntry =
  import.meta.env.DEV || import.meta.env.MODE === 'e2e' ? readTestEntry(location.search) : null

// 입력 진단 기록(`?inputlog`)은 개발 서버에서만 켠다. 화면 키보드의 이벤트 순서를 실제 기기에서 본다.
// 운영 빌드에서는 이 조건이 false로 굳어 기록 모듈이 결과물에서 빠진다.
if (import.meta.env.DEV && new URLSearchParams(location.search).has('inputlog')) {
  void import('./input-log').then(({ startInputLog }) => startInputLog())
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App testEntry={testEntry} />
  </StrictMode>,
)
