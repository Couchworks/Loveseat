import { skillLabelPrefix, skillPaths, skillSlugs, skillSlugSchema, type Skill } from '@loveseat/shared'
import type { ProjectRow, WorkItemRow } from '../db/schema.ts'
import { asCode } from '../github/asCode.ts'
import type { GitHubClient } from '../github/client.ts'
import { inTime } from '../github/inTime.ts'
import { InvalidSkill, parseSkill } from './parseSkill.ts'

export type Resolved = { skill: Skill } | { problem: string }

/** The first `SKILL.md` of the skill on the main branch, with its path, or null when there is none. */
async function firstSkillFile(github: GitHubClient, { installationId, repo }: ProjectRow, slug: string) {
  for (const path of skillPaths(slug)) {
    const text = await github.defaultBranchFile({ installationId, repo }, path)
    if (text !== null) return { path, text }
  }
  return null
}

/** The skill a skill Work Item's `skill:` label names, read from the main branch, or what to fix to get it. */
export async function resolveSkill(
  github: GitHubClient | null,
  project: ProjectRow,
  item: WorkItemRow,
): Promise<Resolved> {
  const slugs = skillSlugs(item.labels)
  const labels = slugs.map((slug) => asCode(skillLabelPrefix + slug))
  if (slugs.length === 0)
    return { problem: `${item.key} has no ${asCode(skillLabelPrefix)} label: add one, then Retry.` }
  if (slugs.length > 1) {
    return {
      problem: `${item.key} has several ${asCode(skillLabelPrefix)} labels (${labels.join(', ')}): keep one, then Retry.`,
    }
  }
  const [slug] = slugs
  if (!skillSlugSchema.safeParse(slug).success) {
    return { problem: `The label ${labels[0]} names no skill: use lowercase letters, digits and -.` }
  }
  const unread = { problem: `GitHub couldn't be read to find skill ${asCode(slug)}: Retry.` }
  if (!github) return unread
  let file: Awaited<ReturnType<typeof firstSkillFile>>
  try {
    file = await inTime(firstSkillFile(github, project, slug))
  } catch (error) {
    console.error(`GitHub: could not read skill ${slug} of ${project.repo}:`, error)
    return unread
  }
  if (!file) {
    const [first, second] = skillPaths(slug).map(asCode)
    return { problem: `No skill ${asCode(slug)} on the main branch: Loveseat looked for ${first} and ${second}.` }
  }
  try {
    return { skill: parseSkill(slug, file.path, file.text) }
  } catch (error) {
    if (error instanceof InvalidSkill) return { problem: `${asCode(file.path)}: ${error.message}` }
    throw error
  }
}
