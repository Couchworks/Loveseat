import { repositoryGuideUrl } from '@loveseat/shared'
import { useQuery } from '@tanstack/react-query'
import { Link, useNavigate } from '@tanstack/react-router'
import { ExternalLink, SquareKanban } from 'lucide-react'
import { Loading } from '@/components/Loading'
import { Problem } from '@/components/Problem'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { projectPreviewsNames } from '@/lib/flowWords'
import { projectQuery } from '@/lib/projectQueries'
import { projectWorkItemsQuery } from '@/lib/workItemQueries'
import { DeleteProjectDialog } from '@/projects/DeleteProjectDialog'
import { EditProjectDialog } from '@/projects/EditProjectDialog'
import { FlowView } from '@/projects/FlowView'
import { NoWorkItemsYet } from '@/projects/NoWorkItemsYet'
import { PersonasView } from '@/projects/PersonasView'
import { PrivateFilesView } from '@/projects/PrivateFilesView'
import { SkillsView } from '@/projects/SkillsView'
import { Page } from '@/shell/Page'
import { WorkItemsTable } from '@/workItems/WorkItemsTable'

export function ProjectPage({ projectKey }: { projectKey: string }) {
  const project = useQuery(projectQuery(projectKey)).data?.project
  const workItems = useQuery(projectWorkItemsQuery(projectKey))
  const navigate = useNavigate()
  return (
    <Page
      title={projectKey}
      crumbs={[{ label: 'Projects', link: { to: '/projects' } }]}
      actions={
        <>
          <Button
            variant="outline"
            nativeButton={false}
            render={<Link to="/projects/$projectKey/board" params={{ projectKey }} />}
          >
            <SquareKanban data-icon="inline-start" />
            <span className="max-sm:sr-only">Board</span>
          </Button>
          {project && (
            <>
              <EditProjectDialog project={project} />
              <DeleteProjectDialog project={project} onDeleted={() => navigate({ to: '/projects' })} />
            </>
          )}
        </>
      }
    >
      {project && (
        <div className="text-muted-foreground -mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
          <span className="text-foreground text-lg">{project.name}</span>
          <a
            href={`https://github.com/${project.repo}`}
            className="font-mono text-xs underline-offset-4 hover:underline"
          >
            {project.repo}
          </a>
          <a
            href={repositoryGuideUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-xs underline-offset-4 hover:underline"
          >
            Repository guide
            <ExternalLink aria-hidden className="size-3" />
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
          <span className="inline-flex items-center gap-1">
            label <Badge variant="outline">{project.label}</Badge>
          </span>
          <span>Previews: {projectPreviewsNames[project.previews]}</span>
          <span>Attachments: {project.privateAttachments ? 'private, for signed-in Users' : 'public'}</span>
          {project.privateFiles && <Badge variant="outline">Private files</Badge>}
        </div>
      )}
      {workItems.isPending && <Loading />}
      <Problem error={workItems.error} />
      {workItems.data?.workItems.length === 0 && <NoWorkItemsYet project={project} />}
      {workItems.data && workItems.data.workItems.length > 0 && (
        <WorkItemsTable workItems={workItems.data.workItems} showProject={false} />
      )}
      <FlowView project={project} />
      {project && <PrivateFilesView project={project} />}
      {project && <PersonasView projectKey={project.key} repo={project.repo} />}
      {project && <SkillsView projectKey={project.key} repo={project.repo} />}
    </Page>
  )
}
