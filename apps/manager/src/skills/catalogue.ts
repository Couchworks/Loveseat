import { skillRoots, skillSlugSchema, type InvalidSkillFile, type Skill, type SkillsResponse } from '@loveseat/shared'
import type { ProjectRow } from '../db/schema.ts'
import type { GitHubClient, RepoRef } from '../github/client.ts'
import { inTime } from '../github/inTime.ts'
import { InvalidSkill, parseSkill } from './parseSkill.ts'

type Found = { slug: string; path: string; text: string | null }

const badFolderName = "Its folder name can't be a label: use lowercase letters, digits and `-`."

async function skillFolders(github: GitHubClient, repo: RepoRef) {
  const listed = await Promise.all(
    skillRoots.map(async (root) => (await github.defaultBranchSubfolders(repo, root)).map((name) => ({ root, name }))),
  )
  return listed.flat()
}

async function readSkillFiles(github: GitHubClient, repo: RepoRef) {
  const folders = await skillFolders(github, repo)
  return Promise.all(
    folders.map(async ({ root, name }): Promise<Found> => {
      const path = `${root}/${name}/SKILL.md`
      if (!skillSlugSchema.safeParse(name).success) return { slug: name, path: `${root}/${name}`, text: null }
      return { slug: name, path, text: await github.defaultBranchFile(repo, path) }
    }),
  )
}

// The first root holding a slug's `SKILL.md` wins even when that file is invalid, as when a Run resolves the skill.
function catalogue(found: Found[]): Omit<SkillsResponse, 'repositoryRead'> {
  const skills: Skill[] = []
  const invalid: InvalidSkillFile[] = []
  const taken = new Set<string>()
  for (const { slug, path, text } of found) {
    if (!skillSlugSchema.safeParse(slug).success) {
      invalid.push({ path, problem: badFolderName })
      continue
    }
    if (text === null || taken.has(slug)) continue
    taken.add(slug)
    try {
      skills.push(parseSkill(slug, path, text))
    } catch (error) {
      if (!(error instanceof InvalidSkill)) throw error
      invalid.push({ path, problem: error.message })
    }
  }
  return {
    skills: skills.sort((a, b) => a.slug.localeCompare(b.slug)),
    invalid: invalid.sort((a, b) => a.path.localeCompare(b.path)),
  }
}

/** The skills on the default branch of a Project's repository, for its Project page. */
export async function skillCatalogue(github: GitHubClient | null, project: ProjectRow): Promise<SkillsResponse> {
  const unread = { skills: [], invalid: [], repositoryRead: false }
  if (!github) return unread
  const { installationId, repo } = project
  try {
    const found = await inTime(readSkillFiles(github, { installationId, repo }))
    return { ...catalogue(found), repositoryRead: true }
  } catch (error) {
    console.error(`GitHub: could not read the skills of ${repo}:`, error)
    return unread
  }
}
