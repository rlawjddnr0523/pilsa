import type { Theme } from './theme'

/** 테마 스위치의 이름. 이름은 바뀔 테마를 알려 준다(어두운 테마일 때 "밝은 테마로 바꾸기"). E2E도 이 이름으로 스위치를 찾는다. */
export function themeSwitchLabel(target: Theme): string {
  return `${target === 'light' ? '밝은' : '어두운'} 테마로 바꾸기`
}
