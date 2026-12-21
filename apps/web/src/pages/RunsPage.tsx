import { useInfiniteQuery } from '@tanstack/react-query'
import { useState } from 'react'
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
  // Held apart from runs.error: the next poll resets isFetchNextPageError and clears the error once it succeeds,
  // but a failed older page's error belongs in the footer until the user retries.
  const [olderError, setOlderError] = useState<unknown>(null)
  const loadOlder = async () => {
    // Cleared only once the retry settles: until then runs.error still holds the old error, which would show at the top.
    const result = await runs.fetchNextPage()
    setOlderError(result.isFetchNextPageError ? result.error : null)
    return result
  }
  return (
    <Page title="Runs" actions={<NewRunDialog />}>
      {runs.isPending && <Loading />}
      <Problem error={runs.error === olderError ? null : runs.error} />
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
              error={olderError}
              onLoadMore={loadOlder}
            />
          )}
        </>
      )}
    </Page>
  )
}
