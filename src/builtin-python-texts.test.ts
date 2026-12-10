import { expect, test } from 'vitest'
import { testBuiltinCodeTexts } from './builtin-code-text-checks'
import { builtinPythonTexts } from './builtin-python-texts'

testBuiltinCodeTexts('python', builtinPythonTexts)

test.each(builtinPythonTexts.map((text) => [text.title, text] as const))(
  '%s: 세 따옴표 문자열을 쓰지 않는다',
  (_title, text) => {
    expect(text.source).not.toMatch(/"""|'''/)
  },
)
