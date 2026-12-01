import { expect, test } from 'vitest'
import { normalize } from './normalize'

test('굽은 따옴표는 곧은 따옴표로 바뀐다', () => {
  expect(normalize('“안녕”, ‘그래’')).toBe('"안녕", \'그래\'')
})

test('줄임표는 점 세 개로 바뀐다', () => {
  expect(normalize('그리고…')).toBe('그리고...')
})

test('연속 공백은 한 칸이 되고 탭은 공백이 된다', () => {
  expect(normalize('가   나\t\t다')).toBe('가 나 다')
})

test('줄바꿈과 문단 구분은 공백 한 칸으로 이어 붙는다', () => {
  expect(normalize('첫째 줄\n둘째 줄\r\n\r\n새 문단')).toBe('첫째 줄 둘째 줄 새 문단')
})

test('앞뒤 공백은 없앤다', () => {
  expect(normalize('  \n 가나 \t')).toBe('가나')
})

test('이모지와 칠 수 없는 문자는 제거한다', () => {
  expect(normalize('좋아요 👍🏽 정말 ❤️!')).toBe('좋아요 정말 !')
  expect(normalize('「서시」​')).toBe('서시')
})

test('한글, 낱자모, 영문, 숫자, 문장부호는 그대로 둔다', () => {
  const text = 'ㅋㅋ Hello, World! 1+1=2 (a_b) ~`@#$%^&*-[]{}|\\;:/?<>'
  expect(normalize(text)).toBe(text)
})

test('문자를 제거해 생긴 연속 공백도 한 칸으로 합친다', () => {
  expect(normalize('가 😀 나')).toBe('가 나')
})

test('칠 수 있는 글자가 없으면 빈 문자열이다', () => {
  expect(normalize(' 😀 \n\t「」')).toBe('')
})
