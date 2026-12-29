import { skillFileSchema, skillSlugSchema, type Skill } from '@loveseat/shared'
import { frontmatterOf, InvalidFrontmatter, problemOf } from '../repository/frontmatter.ts'

/** Why a `SKILL.md` is no skill, worded for the people who wrote it. */
export class InvalidSkill extends Error {}

function frontmatterOrThrow(text: string) {
  try {
    return frontmatterOf(text).frontmatter
  } catch (error) {
    if (error instanceof InvalidFrontmatter) throw new InvalidSkill(error.message)
    throw error
  }
}

/** Reads the `SKILL.md` at `path` of the skill `slug`; Loveseat needs only its name and description. */
export function parseSkill(slug: string, path: string, text: string): Skill {
  const checkedSlug = skillSlugSchema.safeParse(slug)
  if (!checkedSlug.success) throw new InvalidSkill(problemOf(checkedSlug.error))
  const frontmatter = skillFileSchema.safeParse(frontmatterOrThrow(text))
  if (!frontmatter.success) throw new InvalidSkill(problemOf(frontmatter.error))
  const { name, description } = frontmatter.data
  return { slug: checkedSlug.data, name, description, path }
}
