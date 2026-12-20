import { useQuery } from '@tanstack/react-query'
import { useRef } from 'react'
import { EmptyState } from '@/components/EmptyState'
import { Loading } from '@/components/Loading'
import { Problem } from '@/components/Problem'
import { Button } from '@/components/ui/Button'
import { workItemsQuery } from '@/lib/workItemQueries'
import { Page } from '@/shell/Page'
import { GroupedWorkItems } from '@/workItems/GroupedWorkItems'
import { WorkItemsToolbar } from '@/workItems/WorkItemsToolbar'
import { clearFilters, countLabel, filterWorkItems, isFiltered, type WorkItemView } from '@/workItems/workItemView'

export function WorkItemsPage({
  view,
  onViewChange,
}: {
  view: WorkItemView
  onViewChange: (view: WorkItemView) => void
}) {
  const workItems = useQuery(workItemsQuery)
  const searchRef = useRef<HTMLInputElement>(null)
  const all = workItems.data?.workItems
  const shown = all ? filterWorkItems(all, view) : []
  const clear = () => {
    onViewChange(clearFilters(view))
    searchRef.current?.focus()
  }
  return (
    <Page
      title="Work Items"
      actions={
        all &&
        all.length > 0 && (
          <span aria-live="polite" className="text-muted-foreground text-sm">
            {countLabel(shown.length, all.length, isFiltered(view))}
          </span>
        )
      }
    >
      {workItems.isPending && <Loading />}
      <Problem error={workItems.error} />
      {all?.length === 0 && (
        <EmptyState title="No Work Items yet">Label an issue in a Project&apos;s repository to create one.</EmptyState>
      )}
      {all && all.length > 0 && (
        <>
          <WorkItemsToolbar view={view} items={all} onViewChange={onViewChange} onClear={clear} searchRef={searchRef} />
          {shown.length === 0 ? (
            <EmptyState title="No Work Items match">
              <p>Try other filters or a different search.</p>
              <Button variant="outline" size="sm" className="mt-3" onClick={clear}>
                Clear filters
              </Button>
            </EmptyState>
          ) : (
            <GroupedWorkItems items={shown} group={view.group} />
          )}
        </>
      )}
    </Page>
  )
}
