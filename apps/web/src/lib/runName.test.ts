import { describe, expect, it } from 'vitest'
import { runWorkItemLabel } from './runName'

describe('runWorkItemLabel', () => {
  it('names the Agent the Run played on its Work Item', () => {
    expect(runWorkItemLabel({ role: 'Robust Planner', part: null, workItemKey: 'LOVE-16' })).toBe(
      'Robust Planner on LOVE-16',
    )
    expect(runWorkItemLabel({ role: null, part: { number: 2, title: 'Web page' }, workItemKey: 'LOVE-11' })).toBe(
      'Builder on LOVE-11 · Part 2',
    )
    expect(runWorkItemLabel({ role: null, part: null, workItemKey: 'LOVE-9' })).toBe('on LOVE-9')
  })
})
