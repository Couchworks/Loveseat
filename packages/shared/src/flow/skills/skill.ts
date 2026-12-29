import { z } from 'zod'
import type { PhaseKey } from '../types.ts'

export const skillLabelPrefix = 'skill:'

export const skillSlugSchema = z
  .string()
  .regex(/^[a-z0-9-]+$/, 'Use lowercase letters, digits and - in the name of the skill')

/** The slugs the issue's `skill:<slug>` labels name, each once, in alphabetical order, not yet checked. */
export function skillSlugs(labels: string[]) {
  const slugs = labels
    .map((label) => label.toLowerCase())
    .filter((label) => label.startsWith(skillLabelPrefix))
    .map((label) => label.slice(skillLabelPrefix.length))
  return [...new Set(slugs)].sort()
}

/**
 * The frontmatter of a `SKILL.md`. Loose, because real skills carry keys such as `allowed-tools` and `license`
 * that Loveseat doesn't honour but mustn't refuse. The limits are the Agent Skills format's own.
 */
export const skillFileSchema = z.looseObject({
  name: z.string().trim().min(1).max(64),
  description: z.string().trim().min(1).max(1024),
})

export const skillSchema = z.object({
  slug: skillSlugSchema,
  name: z.string(),
  description: z.string(),
  /** Where its `SKILL.md` is in the repository, such as `.agents/skills/release-notes/SKILL.md`. */
  path: z.string(),
})
export type Skill = z.infer<typeof skillSchema>

/** Where a repository keeps its skills, the first winning when both have the same skill. */
export const skillRoots = ['.agents/skills', '.claude/skills'] as const

export const skillPaths = (slug: string) => skillRoots.map((root) => `${root}/${slug}/SKILL.md`)

/** The Phases a skill Work Item never runs: its skill says what to do. */
export const skippedForSkill: PhaseKey[] = ['triage', 'spec', 'plan']

export const invalidSkillFileSchema = z.object({ path: z.string(), problem: z.string() })
export type InvalidSkillFile = z.infer<typeof invalidSkillFileSchema>

export const skillsResponseSchema = z.object({
  skills: z.array(skillSchema),
  /** The repository's skill folders that were left out, and why. */
  invalid: z.array(invalidSkillFileSchema),
  /** False when GitHub couldn't be read, so nothing is listed. */
  repositoryRead: z.boolean(),
})
export type SkillsResponse = z.infer<typeof skillsResponseSchema>
