import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { listFilesScript } from './listings.ts'

it('lists each non-empty file with its Git blob hash, leaving out symlinks, and ends with done', () => {
  const folder = mkdtempSync(join(tmpdir(), 'loveseat-files-'))
  mkdirSync(join(folder, 'art'))
  writeFileSync(join(folder, 'art', 'hello.txt'), 'hello\n')
  writeFileSync(join(folder, 'empty.txt'), '')
  symlinkSync(join(folder, 'art', 'hello.txt'), join(folder, 'link.txt'))

  const output = execFileSync('node', ['--input-type=module', '-e', listFilesScript, folder], { encoding: 'utf8' })

  expect(
    output
      .trim()
      .split('\n')
      .map((line) => JSON.parse(line)),
  ).toEqual([
    { path: 'art/hello.txt', size: 6, sha: 'ce013625030ba8dba906f756967f9e9ca394464a' },
    { done: true, unreadable: [] },
  ])
})
