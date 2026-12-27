import { expect, it } from 'vitest'
import { builtInPersonas } from './builtIns.ts'
import { choosePersona } from './choosePersona.ts'

const choose = (labels: string[], phase: Parameters<typeof choosePersona>[2]) => {
  const { persona, passedOver, unknown } = choosePersona(builtInPersonas, labels, phase)
  return { persona: persona?.slug ?? null, passedOver: passedOver.map((one) => one.slug), unknown }
}

it('takes the Persona a persona: label names, whatever its case, in the Phases it applies to', () => {
  const labels = ['loveseat', 'Persona:UI-Designer', 'persona:qa-tester']

  expect(choose(labels, 'implement')).toEqual({ persona: 'ui-designer', passedOver: [], unknown: [] })
  expect(choose(['persona:qa-tester'], 'implement').persona).toBeNull()
  expect(choose(['persona:qa-tester'], 'validate').persona).toBeNull()
})

it('ignores generic labels', () => {
  expect(choose(['ui', 'security', 'ui-designer'], 'implement')).toEqual({ persona: null, passedOver: [], unknown: [] })
})

it('takes the lowest slug when several apply, and names the others', () => {
  expect(choose(['persona:ux-engineer', 'persona:ui-designer'], 'review')).toEqual({
    persona: 'ui-designer',
    passedOver: ['ux-engineer'],
    unknown: [],
  })
})

it('ignores a label that names no Persona, and names it', () => {
  expect(choose(['persona:wizard', 'persona:tech-writer'], 'spec')).toEqual({
    persona: 'tech-writer',
    passedOver: [],
    unknown: ['wizard'],
  })
})
