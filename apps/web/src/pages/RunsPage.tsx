import { useInfiniteQuery } from '@tanstack/react-query'
import { EmptyState } from '@/components/EmptyState'
import { Loading } from '@/components/Loading'
import { Problem } from '@/components/Problem'
import { runsQuery } from '@/lib/runQueries'
import { NewRunDialog } from '@/runs/NewRunDialog'
import { OlderRunsFooter } from '@/runs/OlderRunsFooter'
import { RunsTable } from '@/runs/RunsTable'
import { Page } from '@/shell/Page'

export function RunsPage() {
  const runs = useInfiniteQuery(runsQuery)
  const pages = runs.data?.pages
  const loaded = pages?.flatMap((page) => page.runs)
  const paged = runs.hasNextPage || (pages?.length ?? 0) > 1
  return (
    <Page title="Runs" actions={<NewRunDialog />}>
      {runs.isPending && <Loading />}
      <Problem error={runs.isFetchNextPageError ? null : runs.error} />
      {loaded?.length === 0 && (
        <EmptyState title="No Runs yet">
          Every agent session in a container shows up here with its live transcript.
        </EmptyState>
      )}
      {loaded && loaded.length > 0 && (
        <>
          <RunsTable runs={loaded} groupByWorkItem />
          {paged && (
            <OlderRunsFooter
              shown={loaded.length}
              hasMore={runs.hasNextPage}
              loading={runs.isFetchingNextPage}
              error={runs.isFetchNextPageError ? runs.error : null}
              onLoadMore={() => runs.fetchNextPage()}
            />
          )}
        </>
      )}
    </Page>
  )
}
