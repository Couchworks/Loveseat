import type { Project } from '@loveseat/shared'
import { cn } from 'cn'

type RepoProjectsHintProps = { id: string; projects: Project[]; repo: string; label: string }

const sameLabel = (one: string, other: string) => one.trim().toLowerCase() === other.trim().toLowerCase()

const listOf = (parts: string[]) => `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}`

export function RepoProjectsHint({ id, projects, repo, label }: RepoProjectsHintProps) {
  if (projects.length === 0) return null
  // Intake gives an issue to the first Project on the repo with its label, so a second one would get none.
  const clash = projects.find((project) => sameLabel(project.label, label))
  const existing =
    projects.length === 1
      ? `Project ${projects[0].key}, labelled ${projects[0].label}`
      : `Projects ${listOf(projects.map((project) => `${project.key} (labelled ${project.label})`))}`
  return (
    <p id={id} className={cn('text-xs', clash ? 'text-destructive' : 'text-muted-foreground')}>
      {repo} already has {existing}.
      {clash && ` Issues with this label go to ${clash.key}, so give this one a different label.`}
    </p>
  )
}
