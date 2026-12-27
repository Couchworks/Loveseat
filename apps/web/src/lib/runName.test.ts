import type { Run } from '@loveseat/shared'
import { describe, expect, it } from 'vitest'
import { runRoleLabel, runWorkItemLabel } from './runName'

const run = (fields: Partial<Pick<Run, 'role' | 'persona' | 'part' | 'workItemKey'>>) => ({
  role: null,
  persona: null,
  part: null,
  workItemKey: 'LOVE-9',
  ...fields,
})

describe('runWorkItemLabel', () => {
  it('names the Agent the Run played on its Work Item', () => {
    expect(runWorkItemLabel(run({ role: 'Robust Planner' }))).toBe('Robust Planner on LOVE-9')
    expect(runWorkItemLabel(run({ part: { number: 2, title: 'Web page' } }))).toBe('Builder on LOVE-9 · Part 2')
    expect(runWorkItemLabel(run({}))).toBe('on LOVE-9')
  })
})

describe('runRoleLabel', () => {
  it('names the Persona that shaped the Agent, but not twice when the Persona is the Agent', () => {
    const shaped = { role: 'Builder', persona: 'UI Designer' }
    expect(runRoleLabel(run(shaped))).toBe('Builder · UI Designer')
    expect(runRoleLabel(run({ ...shaped, part: { number: 2, title: 'Web page' } }))).toBe(
      'Builder · UI Designer · Part 2: Web page',
    )
    expect(runRoleLabel(run({ role: 'QA Tester', persona: 'QA Tester' }))).toBe('QA Tester')
  })
})
