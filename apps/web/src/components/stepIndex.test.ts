import { describe, expect, it } from 'vitest'
import { stepIndex } from './stepIndex'

describe('stepIndex', () => {
  it('wraps past either end', () => {
    expect(stepIndex(4, 1, 5)).toBe(0)
    expect(stepIndex(0, -1, 5)).toBe(4)
    expect(stepIndex(1, 1, 5)).toBe(2)
  })
})
