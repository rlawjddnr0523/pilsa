// 결과 저장 계층. MVP에서는 결과를 저장하지 않고 세션 메모리에만 두므로 인터페이스만 정의한다.
// 나중에 브라우저 저장소 등에 저장할 때 이 인터페이스를 구현한다. ADR-0002 참고.

import type { AttemptResult } from './attempt'

/** 판의 결과를 저장하고 다시 읽는 곳 */
export interface ResultStore {
  /** 결과 하나를 저장한다. */
  save(result: AttemptResult): Promise<void>
  /** 저장된 결과를 오래된 것부터 읽는다. */
  load(): Promise<readonly AttemptResult[]>
}
