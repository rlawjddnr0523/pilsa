import { fireEvent } from '@testing-library/dom'
import { afterEach, beforeEach, expect, test } from 'vitest'
import { startInputLog } from './input-log'

let input: HTMLInputElement
let stop: () => void

beforeEach(() => {
  input = document.createElement('input')
  document.body.append(input)
  stop = startInputLog()
})

afterEach(() => {
  stop()
  input.remove()
})

/** 기록 칸의 줄들. 앞의 경과 시간(ms)은 뺀다. */
function loggedLines(): string[] {
  const panel = document.querySelector('pre')!
  return panel.textContent!.split('\n').map((line) => line.replace(/^\d+ /, ''))
}

test('입력란 이벤트를 새 줄이 위에 오게 적고, 앱이 바꾼 입력란의 글도 함께 적는다', () => {
  // 앱이 입력란을 비우는 것처럼 처리한다.
  input.addEventListener('input', () => (input.value = ''))

  fireEvent.keyDown(input, { key: 'ㅎ', keyCode: 0 })
  fireEvent.input(input, {
    target: { value: 'ㅎ' },
    data: 'ㅎ',
    inputType: 'insertText',
    isComposing: false,
  })
  fireEvent.compositionUpdate(input, { data: '하' })

  expect(loggedLines()).toEqual([
    'compositionupdate data="하" v=""',
    'input insertText data="ㅎ" v="ㅎ"→""',
    'keydown key="ㅎ" code=0 v=""',
  ])
})

test('멈추면 기록 칸을 없애고 더 적지 않는다', () => {
  stop()
  fireEvent.keyDown(input, { key: 'a' })

  expect(document.querySelector('pre')).toBeNull()
})
