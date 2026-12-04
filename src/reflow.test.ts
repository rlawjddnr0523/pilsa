import { describe, expect, test } from 'vitest'
import { codeSource, joinLines } from './reflow'

test('줄바꿈은 공백 한 칸으로 이어 붙인다', () => {
  expect(joinLines('첫 줄\n둘째 줄')).toBe('첫 줄 둘째 줄')
})

test('문단 구분(빈 줄)도 공백 한 칸이 된다', () => {
  expect(joinLines('첫 문단\n\n둘째 문단')).toBe('첫 문단 둘째 문단')
})

test('줄 끝과 줄 머리의 공백, CRLF도 한 칸으로 합친다', () => {
  expect(joinLines('가나  \r\n  다라')).toBe('가나 다라')
})

test('글 앞뒤의 줄바꿈은 없앤다', () => {
  expect(joinLines('\n가나\n')).toBe('가나')
})

test('줄바꿈 없는 글은 그대로 둔다', () => {
  expect(joinLines('가 나')).toBe('가 나')
})

describe('codeSource', () => {
  test('줄 구조와 들여쓰기, 빈 줄을 그대로 둔다', () => {
    expect(codeSource('a {\n\n\tb;\n    c;\n}')).toBe('a {\n\n\tb;\n    c;\n}')
  })

  test('Windows 줄바꿈은 줄바꿈 글자 하나로 바꾼다', () => {
    expect(codeSource('a\r\nb\rc')).toBe('a\nb\nc')
  })

  test.each(['a\n', 'a\n\n\n', 'a\r\n', 'a\n    \n\t\n'])(
    '파일 끝의 줄바꿈과 빈 줄은 넣지 않는다 (%j)',
    (text) => {
      expect(codeSource(text)).toBe('a')
    },
  )
})
