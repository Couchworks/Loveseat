import type { InvalidPersonaFile, Persona } from '@loveseat/shared'
import type { ProjectRow } from '../db/schema.ts'
import type { FolderFile, GitHubClient } from '../github/client.ts'
import { inTime } from '../github/inTime.ts'
import { mergePersonas } from './mergePersonas.ts'

export const personasFolder = '.loveseat/personas'

export type Catalogue = {
  personas: Persona[]
  invalid: InvalidPersonaFile[]
  /** Whether GitHub could be read; when it couldn't, the catalogue holds the Built-in Personas alone. */
  repositoryRead: boolean
}

async function personaFiles(github: GitHubClient | null, project: ProjectRow): Promise<FolderFile[] | null> {
  if (!github) return null
  const { installationId, repo } = project
  try {
    const files = await inTime(github.defaultBranchFolder({ installationId, repo }, personasFolder))
    return files.filter(({ name }) => name.endsWith('.md'))
  } catch (error) {
    console.error(`GitHub: could not read ${personasFolder} of ${repo}:`, error)
    return null
  }
}

/** The Personas a Project's Phases choose from. */
export async function catalogueOf(github: GitHubClient | null, project: ProjectRow): Promise<Catalogue> {
  const files = await personaFiles(github, project)
  return { ...mergePersonas(files ?? []), repositoryRead: files !== null }
}
