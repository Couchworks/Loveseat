import type { Installation, Project } from '@loveseat/shared'
import type { OptionGroup } from '@/components/SearchableDropdown'

// The manager compares repos without case.
export const projectsOfRepo = (projects: Project[], repo: string) =>
  projects.filter((project) => project.repo.toLowerCase() === repo.toLowerCase())

const noteFor = (projects: Project[]) => {
  if (projects.length === 0) return undefined
  const keys = projects.map((project) => project.key).join(', ')
  return projects.length === 1 ? `Project ${keys}` : `Projects ${keys}`
}

export function repoGroups(installations: Installation[], projects: Project[]): OptionGroup[] {
  return installations
    .filter((installation) => installation.repos.length > 0)
    .map((installation) => ({
      label: installation.account || installation.repos[0].split('/')[0],
      options: installation.repos.map((repo) => ({
        value: repo,
        label: repo,
        note: noteFor(projectsOfRepo(projects, repo)),
      })),
    }))
}
