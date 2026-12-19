import { isRunActive } from '@sofa-lite/shared'
import { useQuery } from '@tanstack/react-query'
import { Loading } from '@/components/Loading'
import { Problem } from '@/components/Problem'
import { runQuery } from '@/lib/runQueries'
import { CancelRunButton } from '@/runs/CancelRunButton'
import { RunView } from '@/runs/RunView'
import { Page } from '@/shell/Page'

export function RunPage({ runId }: { runId: number }) {
  const { data, isPending, error } = useQuery(runQuery(runId))
  const run = data?.run
  return (
    <Page
      title={`Run ${runId}`}
      crumbs={[{ label: 'Runs', link: { to: '/runs' } }]}
      actions={run && isRunActive(run.status) && <CancelRunButton run={run} />}
    >
      {isPending && <Loading lines={6} />}
      <Problem error={error} />
      {run && <RunView key={run.id} run={run} />}
    </Page>
  )
}
