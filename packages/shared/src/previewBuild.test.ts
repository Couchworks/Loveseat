import { expect, it } from 'vitest'
import { capturesSchema } from './previewBuild.ts'

it('accepts a captures command that leaves its files in a folder of the repository', () => {
  expect(capturesSchema.parse({ run: './capture.sh', dir: 'captures' })).toEqual({
    run: './capture.sh',
    dir: 'captures',
  })
})

it.each([
  ['an empty command', { run: '  ', dir: 'captures' }],
  ['an absolute folder', { run: './capture.sh', dir: '/captures' }],
  ['a drive folder', { run: './capture.sh', dir: 'C:\\captures' }],
  ['a folder outside the repository', { run: './capture.sh', dir: 'a/../../b' }],
])('refuses %s', (_, captures) => {
  expect(capturesSchema.safeParse(captures).success).toBe(false)
})
