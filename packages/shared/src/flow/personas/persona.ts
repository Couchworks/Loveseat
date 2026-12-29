import { z } from 'zod'
import { builder, integrator, lead, planners, reviewers, showcaser, skillRunner, triager } from '../agents.ts'
import { levels, phaseKeys } from '../types.ts'

/** Triage runs before any Persona would apply, and Validate has no Runs. */
export const personaPhaseSchema = z.enum(phaseKeys).exclude(['triage', 'validate'])
export type PersonaPhase = z.infer<typeof personaPhaseSchema>

export const personaSlugSchema = z
  .string()
  .regex(/^[a-z0-9-]+$/, 'Use lowercase letters, digits and - in the file name')

const agentNames = [triager, lead, builder, skillRunner, ...planners, ...reviewers, integrator, showcaser].map(
  (agent) => agent.name.toLowerCase(),
)

/** The frontmatter of a `.loveseat/personas/<slug>.md`. */
export const personaFileSchema = z
  .object({
    name: z
      .string()
      .trim()
      .regex(/^[\p{L}\p{N} /&-]{1,40}$/u, 'Use up to 40 letters, digits, spaces and -, / or &')
      .refine((name) => !agentNames.includes(name.toLowerCase()), 'An Agent of the Flow already has this name'),
    phases: z
      .array(personaPhaseSchema)
      .min(1)
      .transform((phases) => [...new Set(phases)]),
    level: z.enum(levels).optional(),
  })
  .strict()

export const personaSchema = z.object({
  slug: personaSlugSchema,
  name: z.string(),
  phases: z.array(personaPhaseSchema),
  /** Null keeps the Level of the Agent it shapes, and is `medium` when it joins a Panel. */
  level: z.enum(levels).nullable(),
  /** What every brief that uses the Persona includes. */
  instructions: z.string(),
  /** What the briefs of one Phase add. */
  sections: z.partialRecord(personaPhaseSchema, z.string()),
})
export type Persona = z.infer<typeof personaSchema>
