import type { PhaseKey } from '../types.ts'
import { personaPhaseSchema, type Persona } from './persona.ts'

export const personaLabelPrefix = 'persona:'

/** The slugs the issue's `persona:<slug>` labels name, each once, in alphabetical order. */
export function personaSlugs(labels: string[]) {
  const slugs = labels
    .map((label) => label.toLowerCase())
    .filter((label) => label.startsWith(personaLabelPrefix))
    .map((label) => label.slice(personaLabelPrefix.length))
  return [...new Set(slugs)].sort()
}

export const takesPersona = (phase: PhaseKey) => personaPhaseSchema.safeParse(phase).success

export type PersonaChoice = {
  persona: Persona | null
  /** The Personas that apply to the Phase too, but lost to `persona`. */
  passedOver: Persona[]
  /** The slugs that name no Persona in the catalogue. */
  unknown: string[]
}

/** At most one Persona applies to a Phase: of those its labels name, the lowest slug alphabetically. */
export function choosePersona(catalogue: Persona[], labels: string[], phase: PhaseKey): PersonaChoice {
  const named = personaSlugs(labels).map((slug) => ({ slug, persona: catalogue.find((one) => one.slug === slug) }))
  const [persona = null, ...passedOver] = named.flatMap(({ persona }) =>
    persona?.phases.some((one) => one === phase) ? [persona] : [],
  )
  return { persona, passedOver, unknown: named.filter(({ persona }) => !persona).map(({ slug }) => slug) }
}
