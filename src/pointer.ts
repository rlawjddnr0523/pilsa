import { useSyncExternalStore } from 'react'

const COARSE = '(pointer: coarse)'

function subscribe(onChange: () => void): () => void {
  const query = window.matchMedia?.(COARSE)
  query?.addEventListener('change', onChange)
  return () => query?.removeEventListener('change', onChange)
}

const isCoarse = () => window.matchMedia?.(COARSE).matches ?? false

/**
 * 주 입력이 손가락인 화면(`pointer: coarse`)인지. 폭이 아니라 입력 장치로 가른다.
 * 이 화면에서는 키 안내를 숨기고 손가락 화면 버튼(TouchActions)을 보인다.
 * matchMedia가 없는 환경에서는 거짓이다.
 */
export function useCoarsePointer(): boolean {
  return useSyncExternalStore(subscribe, isCoarse, () => false)
}
