import { useQuery } from '@tanstack/react-query'
import { EmptyState } from '@/components/EmptyState'
import { Loading } from '@/components/Loading'
import { Problem } from '@/components/Problem'
import { githubQuery, projectsQuery } from '@/lib/projectQueries'
import { runnersQuery } from '@/lib/runnerQueries'
import { NewProjectDialog } from '@/projects/NewProjectDialog'
import { NoGitHubApp } from '@/projects/NoGitHubApp'
import { ProjectsTable } from '@/projects/ProjectsTable'
import { Page } from '@/shell/Page'

export function ProjectsPage() {
  const github = useQuery(githubQuery)
  const projects = useQuery(projectsQuery)
  const runnersData = useQuery(runnersQuery).data
  const nameOf = (id: number | null) => runnersData?.runners.find((runner) => runner.id === id)?.name
  const runnerNameOf = (id: number | null) => {
    if (id !== null) return nameOf(id) ?? '—'
    if (!runnersData) return 'Site default'
    return `Site default · ${nameOf(runnersData.defaultRunnerId) ?? 'none set'}`
  }
  const configured = github.data?.configured === true

  return (
    <Page title="Projects" actions={<NewProjectDialog disabled={!configured} />}>
      {(projects.isPending || github.isPending) && <Loading />}
      <Problem error={projects.error ?? github.error} />
      {github.data && !configured && <NoGitHubApp />}
      {configured && projects.data?.projects.length === 0 && (
        <EmptyState title="No Projects yet">
          A Project ties a GitHub repository and a label to a key such as WEB.
        </EmptyState>
      )}
      {projects.data && projects.data.projects.length > 0 && (
        <ProjectsTable projects={projects.data.projects} runnerNameOf={runnerNameOf} />
      )}
    </Page>
  )
}
