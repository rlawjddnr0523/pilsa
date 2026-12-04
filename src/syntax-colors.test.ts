import { describe, expect, test } from 'vitest'
import type { CodeLanguage } from './language'
import { syntaxColors, type SyntaxKind } from './syntax-colors'

/** 문법 색이 붙은 이어진 글자를 [글, 종류]로 묶는다. 색이 없는 글자는 빠진다. */
function colored(source: string, language: CodeLanguage): [string, SyntaxKind][] {
  const kinds = syntaxColors(source, language)
  const runs: [string, SyntaxKind][] = []
  let previous: SyntaxKind | undefined
  Array.from(source).forEach((char, i) => {
    const kind = kinds[i]
    if (kind !== undefined) {
      if (kind === previous) runs.at(-1)![0] += char
      else runs.push([char, kind])
    }
    previous = kind
  })
  return runs
}

describe('문법 색의 글자 위치', () => {
  test('C의 키워드, 타입, 숫자의 자리를 구한다', () => {
    expect(colored('return 42;', 'c')).toEqual([
      ['return', 'keyword'],
      ['42', 'number'],
    ])
    expect(colored('int n = 3;', 'c')).toEqual([
      ['int', 'type'],
      ['3', 'number'],
    ])
  })

  test('C의 문자열과 문자(이스케이프 포함), 두 가지 주석의 자리를 구한다', () => {
    expect(colored(String.raw`s = "a\n"; c = 'x';`, 'c')).toEqual([
      [String.raw`"a\n"`, 'string'],
      ["'x'", 'string'],
    ])
    expect(colored('x; // one\n/* two\nlines */', 'c')).toEqual([
      ['// one', 'comment'],
      ['/* two\nlines */', 'comment'],
    ])
  })

  test('C의 전처리 지시문과 함수 이름의 자리를 구한다', () => {
    expect(colored('#include <stdio.h>\nint main(void) { puts("hi"); }', 'c')).toEqual([
      ['#include', 'preprocessor'],
      ['<stdio.h>', 'string'],
      ['int', 'type'],
      ['main', 'function'],
      ['void', 'type'],
      ['puts', 'function'],
      ['"hi"', 'string'],
    ])
  })

  test('Java의 키워드, 타입, 함수 이름, 문자열, 숫자, 주석의 자리를 구한다', () => {
    const source = [
      'public class A { // note',
      '  String s = f("a", 10, 2.5, \'c\', true, null);',
      '}',
    ].join('\n')
    expect(colored(source, 'java')).toEqual([
      ['public', 'keyword'],
      ['class', 'keyword'],
      ['// note', 'comment'],
      ['String', 'type'],
      ['f', 'function'],
      ['"a"', 'string'],
      ['10', 'number'],
      ['2.5', 'number'],
      ["'c'", 'string'],
      ['true', 'keyword'],
      ['null', 'keyword'],
    ])
  })

  test('자리는 UTF-16 단위가 아니라 원문 글자 단위다', () => {
    const source = '// 😀\nreturn 1;'
    expect(syntaxColors(source, 'c')).toHaveLength(Array.from(source).length)
    expect(colored(source, 'c')).toEqual([
      ['// 😀', 'comment'],
      ['return', 'keyword'],
      ['1', 'number'],
    ])
  })
})
