import { joiningRoles } from '../agents.ts'
import type { Agent, Phase } from '../types.ts'
import type { Persona } from './persona.ts'

const shape = (agent: Agent, persona: Persona): Agent => ({ ...agent, level: persona.level ?? agent.level, persona })

/** A Persona shapes the one Agent of a solo Phase and the Builder of each Part, and joins a Panel as one more Agent. */
export function withPersona(phase: Phase, persona: Persona): Phase {
  switch (phase.pattern) {
    case 'solo':
      return { ...phase, lead: phase.lead && shape(phase.lead, persona) }
    case 'parts':
      return { ...phase, panel: phase.panel.map((agent) => shape(agent, persona)) }
    case 'panel':
    case 'review': {
      const instructions = joiningRoles[phase.pattern]
      const joining: Agent = { name: persona.name, level: persona.level ?? 'medium', instructions, persona }
      return { ...phase, panel: [...phase.panel, joining] }
    }
    case 'human':
      return phase
  }
}
