// @vitest-environment node
// 내장 Java 글이 컴파일되는지 확인한다. JDK(javac)가 필요해 `npm run test:compile`(CI)에서만 돈다.
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import { builtinJavaTexts } from './builtin-java-texts'

const flags = ['--release', '17', '-Xlint:all', '-Werror']

describe.runIf(process.env.COMPILE_TEXTS === '1')('내장 Java 글 컴파일', () => {
  let dir = ''
  beforeAll(() => {
    dir = mkdtempSync(join(tmpdir(), 'pilsa-java-'))
  })
  afterAll(() => {
    rmSync(dir, { recursive: true, force: true })
  })

  test.each(builtinJavaTexts.map((text) => [text.id, text] as const))(
    '%s: 파일 하나로 경고 없이 컴파일된다',
    (id, text) => {
      // javac는 파일 이름이 public 클래스 이름과 같아야 컴파일한다.
      const className = /^public class (\w+)/m.exec(text.source)?.[1]
      expect(className).toBeDefined()

      const out = join(dir, id)
      const file = join(mkdtempSync(`${out}-src-`), `${className}.java`)
      writeFileSync(file, `${text.source}\n`)
      const compile = () =>
        execFileSync(process.env.JAVAC ?? 'javac', [...flags, '-d', out, file], { stdio: 'pipe' })

      // 컴파일에 실패하면 던져진 오류에 컴파일러 메시지가 담긴다.
      expect(compile).not.toThrow()
    },
    60_000,
  )
})
