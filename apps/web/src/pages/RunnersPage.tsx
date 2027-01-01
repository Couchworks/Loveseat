import { useQuery } from '@tanstack/react-query'
import { EmptyState } from '@/components/EmptyState'
import { Loading } from '@/components/Loading'
import { Problem } from '@/components/Problem'
import { runnersQuery } from '@/lib/runnerQueries'
import { AddRunnerDialog } from '@/runners/AddRunnerDialog'
import { RunnersTable } from '@/runners/RunnersTable'
import { SiteDefaultRunnerField } from '@/runners/SiteDefaultRunnerField'
import { Page } from '@/shell/Page'

export function RunnersPage() {
  const runners = useQuery(runnersQuery)
  return (
    <Page title="Runners" actions={<AddRunnerDialog />}>
      {runners.isPending && <Loading />}
      <Problem error={runners.error} />
      {runners.data?.runners.length === 0 && (
        <EmptyState title="No Runners yet">A Runner holds the Claude Code credentials that Runs use.</EmptyState>
      )}
      {runners.data && runners.data.runners.length > 0 && (
        <>
          <SiteDefaultRunnerField runners={runners.data.runners} value={runners.data.defaultRunnerId} />
          <RunnersTable runners={runners.data.runners} siteDefaultId={runners.data.defaultRunnerId} />
        </>
      )}
    </Page>
  )
}
