import { expect, it } from 'vitest'
import { parseRange } from '../src/range.ts'

it('reads a first-last, an open-ended and a suffix range, clamped to the file', () => {
  expect(parseRange('bytes=0-9', 100)).toEqual({ offset: 0, length: 10 })
  expect(parseRange('bytes=90-200', 100)).toEqual({ offset: 90, length: 10 })
  expect(parseRange('bytes=95-', 100)).toEqual({ offset: 95, length: 5 })
  expect(parseRange('bytes=-5', 100)).toEqual({ offset: 95, length: 5 })
  expect(parseRange('bytes=-500', 100)).toEqual({ offset: 0, length: 100 })
})

it('calls a range outside the file unsatisfiable', () => {
  expect(parseRange('bytes=100-', 100)).toBe('unsatisfiable')
  expect(parseRange('bytes=100-200', 100)).toBe('unsatisfiable')
  expect(parseRange('bytes=-0', 100)).toBe('unsatisfiable')
  expect(parseRange('bytes=0-', 0)).toBe('unsatisfiable')
  expect(parseRange('bytes=-5', 0)).toBe('unsatisfiable')
})

it('ignores no header, a malformed one, several ranges and other units', () => {
  for (const header of [null, '', 'bytes=', 'bytes=-', 'bytes=a-b', 'bytes=5-2', 'bytes=0-1,5-6', 'items=0-1', '0-9'])
    expect(parseRange(header, 100)).toBeNull()
})
