import { expect, it } from 'vitest'
import { phaseOfRun } from '../defaultFlow.ts'
import { checkFinish } from '../finish.ts'
import { techWriter } from '../personas/techWriter.ts'
import type { Skill } from './skill.ts'

const skill: Skill = {
  slug: 'release-notes',
  name: 'Release notes',
  description: 'Writes the release notes.',
  path: '.agents/skills/release-notes/SKILL.md',
}

it('runs a skill with one Skill Runner, even when the attempt has Parts', () => {
  const phase = phaseOfRun({ phase: 'implement', parts: [], skill })

  expect(phase).toMatchObject({ key: 'implement', pattern: 'solo', lead: { name: 'Skill Runner', level: 'hard' } })
  expect(phase.panel).toEqual([])
})

it('lets a Persona shape the Skill Runner, with its Level', () => {
  const quick = { ...techWriter, level: 'easy' as const }

  expect(phaseOfRun({ phase: 'implement', parts: null, persona: techWriter, skill }).lead).toMatchObject({
    name: 'Skill Runner',
    level: 'hard',
    persona: techWriter,
  })
  expect(phaseOfRun({ phase: 'implement', parts: null, persona: quick, skill }).lead?.level).toBe('easy')
})

it('lets a skill finish without a pull request, but not a change', () => {
  const contract = (fromSkill: boolean) =>
    phaseOfRun({ phase: 'implement', parts: null, skill: fromSkill ? skill : null }).finish!.lead

  expect(checkFinish(contract(true), 'implemented', { pullRequest: null }).ok).toBe(true)
  expect(checkFinish(contract(true), 'implemented', { pullRequest: 12 }).ok).toBe(true)
  expect(checkFinish(contract(true), 'implemented', {}).ok).toBe(false)
  expect(checkFinish(contract(false), 'implemented', { pullRequest: null }).ok).toBe(false)
})
