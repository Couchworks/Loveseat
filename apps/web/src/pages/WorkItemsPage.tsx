import { useQuery } from '@tanstack/react-query'
import { EmptyState } from '@/components/EmptyState'
import { Loading } from '@/components/Loading'
import { Problem } from '@/components/Problem'
import { workItemsQuery } from '@/lib/workItemQueries'
import { Page } from '@/shell/Page'
import { WorkItemsTable } from '@/workItems/WorkItemsTable'

export function WorkItemsPage() {
  const workItems = useQuery(workItemsQuery)
  return (
    <Page title="Work Items">
      {workItems.isPending && <Loading />}
      <Problem error={workItems.error} />
      {workItems.data?.workItems.length === 0 && (
        <EmptyState title="No Work Items yet">Label an issue in a Project&apos;s repository to create one.</EmptyState>
      )}
      {workItems.data && workItems.data.workItems.length > 0 && <WorkItemsTable workItems={workItems.data.workItems} />}
    </Page>
  )
}
