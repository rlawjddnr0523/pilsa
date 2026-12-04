// @vitest-environment node
// 내장 C 글이 컴파일되는지 확인한다. C 컴파일러가 필요해 `npm run test:compile`(CI)에서만 돈다.
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import { builtinCTexts } from './builtin-c-texts'

const flags = ['-std=c17', '-Wall', '-Wextra', '-Wpedantic', '-Werror']

describe.runIf(process.env.COMPILE_TEXTS === '1')('내장 C 글 컴파일', () => {
  let dir = ''
  beforeAll(() => {
    dir = mkdtempSync(join(tmpdir(), 'pilsa-c-'))
  })
  afterAll(() => {
    rmSync(dir, { recursive: true, force: true })
  })

  test.each(builtinCTexts.map((text) => [text.id, text] as const))(
    '%s: 파일 하나로 경고 없이 컴파일된다',
    (id, text) => {
      const file = join(dir, `${id}.c`)
      writeFileSync(file, `${text.source}\n`)
      const compile = () =>
        execFileSync(process.env.CC ?? 'cc', [...flags, file, '-o', join(dir, id)], {
          stdio: 'pipe',
        })

      // 컴파일에 실패하면 던져진 오류에 컴파일러 메시지가 담긴다.
      expect(compile).not.toThrow()
    },
    30_000,
  )
})
