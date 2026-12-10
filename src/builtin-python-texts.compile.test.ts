// @vitest-environment node
// 내장 Python 글이 실행되는지 확인한다. python3가 필요해 `npm run test:compile`(CI)에서만 돈다.
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import { builtinPythonTexts } from './builtin-python-texts'

describe.runIf(process.env.COMPILE_TEXTS === '1')('내장 Python 글 실행', () => {
  let dir = ''
  beforeAll(() => {
    dir = mkdtempSync(join(tmpdir(), 'pilsa-python-'))
  })
  afterAll(() => {
    rmSync(dir, { recursive: true, force: true })
  })

  test.each(builtinPythonTexts.map((text) => [text.id, text] as const))(
    '%s: 파일 하나로 경고 없이 실행된다',
    (id, text) => {
      const file = join(dir, `${id}.py`)
      writeFileSync(file, `${text.source}\n`)
      // 경고도 오류로 다룬다. 실패하면 던져진 오류에 Python의 메시지가 담긴다.
      const run = () =>
        execFileSync(process.env.PYTHON ?? 'python3', ['-W', 'error', file], { stdio: 'pipe' })

      expect(run).not.toThrow()
    },
    30_000,
  )
})
