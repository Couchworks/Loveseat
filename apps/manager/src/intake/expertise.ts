import type { Agent, PersonaPhase, PhaseKey } from '@loveseat/shared'

/** What a Persona adds to its Agent's brief, or nothing without one. */
export function expertiseText({ persona }: Agent, phase: PhaseKey) {
  if (!persona) return ''
  const { name, instructions, sections } = persona
  const article = /^[aeio]/i.test(name) ? 'an' : 'a'
  const general = `You bring the eye of ${article} ${name} to this Run. ${instructions}`.trim()
  return ['## Your expertise', general, sections[phase as PersonaPhase]].filter(Boolean).join('\n\n')
}
