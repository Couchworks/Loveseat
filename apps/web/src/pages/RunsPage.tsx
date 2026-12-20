import { useQuery } from '@tanstack/react-query'
import { EmptyState } from '@/components/EmptyState'
import { Loading } from '@/components/Loading'
import { Problem } from '@/components/Problem'
import { runsQuery } from '@/lib/runQueries'
import { NewRunDialog } from '@/runs/NewRunDialog'
import { RunsTable } from '@/runs/RunsTable'
import { Page } from '@/shell/Page'

export function RunsPage() {
  const runs = useQuery(runsQuery)
  return (
    <Page title="Runs" actions={<NewRunDialog />}>
      {runs.isPending && <Loading />}
      <Problem error={runs.error} />
      {runs.data?.runs.length === 0 && (
        <EmptyState title="No Runs yet">
          Every agent session in a container shows up here with its live transcript.
        </EmptyState>
      )}
      {runs.data && runs.data.runs.length > 0 && <RunsTable runs={runs.data.runs} groupByWorkItem />}
    </Page>
  )
}
