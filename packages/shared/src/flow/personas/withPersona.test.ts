import { expect, it } from 'vitest'
import { defaultFlow, phaseOf, phaseOfRun, splitImplement } from '../defaultFlow.ts'
import { securityEngineer } from './securityEngineer.ts'
import { uiDesigner } from './uiDesigner.ts'

it('shapes the one Agent of a solo Phase, with its Level only when it has one', () => {
  const { lead } = phaseOfRun({ phase: 'integrate', parts: null, persona: uiDesigner })
  expect(lead).toEqual({ ...phaseOf('integrate').lead, persona: uiDesigner })

  expect(phaseOfRun({ phase: 'integrate', parts: null, persona: securityEngineer }).lead).toMatchObject({
    name: 'Integrator',
    level: 'hard',
  })
})

it("shapes a split Implement's Builder, not its Integrator", () => {
  const split = phaseOfRun({ phase: 'implement', parts: [], persona: uiDesigner })

  expect(split.panel).toEqual([{ ...splitImplement.panel[0], persona: uiDesigner }])
  expect(split.lead).toEqual(splitImplement.lead)
})

it('joins a Panel as one more Agent, and leaves the shared Flow as it was', () => {
  const before = structuredClone(defaultFlow.map(({ lead, panel }) => ({ lead, panel })))

  const review = phaseOfRun({ phase: 'review', parts: null, persona: uiDesigner })
  const plan = phaseOfRun({ phase: 'plan', parts: null, persona: securityEngineer })

  expect(review.panel.map(({ name, level }) => `${name} ${level}`)).toEqual([
    'Correctness Reviewer hard',
    'Standards Reviewer medium',
    'UI Designer medium',
  ])
  expect(plan.panel.at(-1)).toMatchObject({ name: 'Security Engineer', level: 'hard' })
  expect(review.lead).toEqual(phaseOf('review').lead)
  expect(defaultFlow.map(({ lead, panel }) => ({ lead, panel }))).toEqual(before)
})
