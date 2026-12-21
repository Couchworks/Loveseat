import { z } from 'zod'

export const partSchema = z
  .object({
    title: z.string().trim().min(1).max(80),
    scope: z.string().trim().min(1),
    dependsOn: z.array(z.number().int().positive()).default([]),
  })
  .strict()

/** A Plan Lead's fields: no `parts` (or `[]`) keeps one Builder; 2 to 5 Parts split Implement. */
export const planFields = z
  .object({ parts: z.array(partSchema).optional() })
  .strict()
  .superRefine(({ parts = [] }, context) => {
    if (parts.length === 1) {
      context.addIssue({
        code: 'custom',
        path: ['parts'],
        message: 'A split needs 2 to 5 Parts; leave `parts` out to keep one Builder.',
      })
    }
    if (parts.length > 5) context.addIssue({ code: 'custom', path: ['parts'], message: 'At most 5 Parts.' })
    parts.forEach((part, at) => {
      for (const dependency of part.dependsOn.filter((one) => one > at)) {
        context.addIssue({
          code: 'custom',
          path: ['parts', at, 'dependsOn'],
          message: `Part ${at + 1} depends on Part ${dependency}, but a Part may depend only on Parts listed before it.`,
        })
      }
    })
  })

export const splitPartSchema = partSchema.extend({ number: z.number().int(), branch: z.string() })
export type PlannedPart = { number: number; title: string; scope: string; dependsOn: number[] }
/** A Part as an Implement attempt froze it, with the branch its Builder works on. */
export type Part = PlannedPart & { branch: string }

/** The Parts a Plan's fields split Implement into, numbered from 1, or null when they don't split it. */
export function numberedParts(fields: unknown): PlannedPart[] | null {
  const parsed = planFields.safeParse(fields ?? {})
  const parts = parsed.success ? (parsed.data.parts ?? []) : []
  return parts.length >= 2 ? parts.map((part, at) => ({ number: at + 1, ...part })) : null
}

/** Named after the approved Plan too, so a new split after a re-plan never continues an old split's branches. */
export const partBranchOf = (workItemKey: string, planRunId: number, number: number) =>
  `loveseat/${workItemKey}-plan-${planRunId}-part-${number}`

/** The Parts an Implement attempt builds, each on a branch of the Plan Phase Run that approved them. */
export const splitParts = (workItemKey: string, planRunId: number, parts: PlannedPart[]): Part[] =>
  parts.map((part) => ({ ...part, branch: partBranchOf(workItemKey, planRunId, part.number) }))

/** `Part 1`, `Parts 1 and 2`, `Parts 1, 2 and 3`. */
export function partsText(numbers: number[]) {
  if (numbers.length === 1) return `Part ${numbers[0]}`
  return `Parts ${numbers.slice(0, -1).join(', ')} and ${numbers.at(-1)}`
}
