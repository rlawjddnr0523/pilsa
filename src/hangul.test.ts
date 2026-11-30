import { describe, expect, test } from 'vitest'
import { canLeadTo, countKeystrokes, toJamo, toSyllable } from './hangul'

describe('toJamo', () => {
  test('음절을 초성, 중성, 종성 자모로 나눈다', () => {
    expect(toJamo('닭')).toEqual(['ㄷ', 'ㅏ', 'ㄺ'])
    expect(toJamo('가')).toEqual(['ㄱ', 'ㅏ'])
  })

  test('음절이 아닌 글자는 그대로 하나만 돌려준다', () => {
    expect(toJamo('ㄲ')).toEqual(['ㄲ'])
    expect(toJamo('ㅘ')).toEqual(['ㅘ'])
    expect(toJamo(' ')).toEqual([' '])
    expect(toJamo('a')).toEqual(['a'])
  })
})

describe('toSyllable', () => {
  test('초성, 중성, 종성 자모를 음절로 합친다', () => {
    expect(toSyllable(['ㄷ', 'ㅏ', 'ㄺ'])).toBe('닭')
    expect(toSyllable(['ㄱ', 'ㅏ'])).toBe('가')
  })

  test('초성만 있으면 그 자모를 돌려준다', () => {
    expect(toSyllable(['ㅎ'])).toBe('ㅎ')
  })

  test('음절이 될 수 없는 자모 조합은 거부한다', () => {
    expect(() => toSyllable(['ㅏ', 'ㄱ'])).toThrow(RangeError)
    expect(() => toSyllable(['ㄱ', 'ㅏ', 'ㄸ'])).toThrow(RangeError)
    expect(() => toSyllable(['', 'ㅏ'])).toThrow(RangeError)
  })

  test('모든 음절은 나눴다가 다시 합치면 제자리로 돌아온다', () => {
    for (let code = 0xac00; code <= 0xd7a3; code++) {
      const syllable = String.fromCodePoint(code)
      expect(toSyllable(toJamo(syllable))).toBe(syllable)
    }
  })
})

describe('countKeystrokes', () => {
  test('자모 하나는 1타이고 Shift는 세지 않는다', () => {
    expect(countKeystrokes('ㄲ')).toBe(1)
    expect(countKeystrokes('ㅒ')).toBe(1)
    expect(countKeystrokes('가')).toBe(2)
    expect(countKeystrokes('빠')).toBe(2)
  })

  test('겹받침과 이중모음은 구성 자모 수만큼 센다', () => {
    expect(countKeystrokes('닭')).toBe(4)
    expect(countKeystrokes('ㅘ')).toBe(2)
    expect(countKeystrokes('ㄺ')).toBe(2)
    expect(countKeystrokes('의')).toBe(3)
    expect(countKeystrokes('없')).toBe(4)
  })

  test('공백, 문장부호, 라틴 문자는 1타다', () => {
    expect(countKeystrokes(' ')).toBe(1)
    expect(countKeystrokes(',')).toBe(1)
    expect(countKeystrokes('A')).toBe(1)
  })

  test('글의 타수는 글자마다 센 타수의 합이다', () => {
    // 하(2) 늘(3) 공백(1) 괴(3) .(1)
    expect(countKeystrokes('하늘 괴.')).toBe(10)
  })
})

describe('canLeadTo', () => {
  test('이중모음은 첫 모음을 친 단계에서도 이어진다', () => {
    expect(canLeadTo('고', '과')).toBe(true)
    expect(canLeadTo('으', '의')).toBe(true)
    expect(canLeadTo('구', '과')).toBe(false)
  })

  test('쌍자음은 Shift와 함께 한 키라서 홑자음에서 이어지지 않는다', () => {
    expect(canLeadTo('ㄱ', '까')).toBe(false)
    expect(canLeadTo('ㄲ', '까')).toBe(true)
  })

  test('다음 글자가 한글 음절이 아니면 도깨비불을 보지 않는다', () => {
    expect(canLeadTo('한', '하', ' ')).toBe(false)
    expect(canLeadTo('한', '하', '나')).toBe(true)
  })

  test('조합 중 글자가 없으면 아직 이어질 수 있다', () => {
    expect(canLeadTo('', '한')).toBe(true)
  })
})
