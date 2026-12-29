import { useQuery } from '@tanstack/react-query'
import { Loading } from '@/components/Loading'
import { Problem } from '@/components/Problem'
import { projectQuery } from '@/lib/projectQueries'
import { projectWorkItemsQuery } from '@/lib/workItemQueries'
import { NoWorkItemsYet } from '@/projects/NoWorkItemsYet'
import { Page } from '@/shell/Page'
import { BoardColumn } from '@/workItems/board/BoardColumn'
import { boardColumns } from '@/workItems/board/boardColumns'

export function BoardPage({ projectKey }: { projectKey: string }) {
  const workItems = useQuery(projectWorkItemsQuery(projectKey))
  const project = useQuery(projectQuery(projectKey)).data?.project
  const items = workItems.data?.workItems
  return (
    <Page
      title="Board"
      crumbs={[
        { label: 'Projects', link: { to: '/projects' } },
        { label: projectKey, link: { to: '/projects/$projectKey', params: { projectKey } } },
      ]}
    >
      {workItems.isPending && <Loading />}
      <Problem error={workItems.error} />
      {items?.length === 0 && <NoWorkItemsYet project={project} />}
      {items && items.length > 0 && (
        <div
          role="region"
          aria-label={`Board of ${projectKey}`}
          tabIndex={0}
          data-scroll-restoration-id="board"
          className="focus-visible:ring-ring/50 flex gap-3 overflow-x-auto rounded-lg pb-2 outline-none focus-visible:ring-3"
        >
          {boardColumns(items).map((column) => (
            <BoardColumn key={column.key} column={column} />
          ))}
        </div>
      )}
    </Page>
  )
}
