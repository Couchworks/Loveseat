import { isRunActive } from '@sofa-lite/shared'
import { useQuery } from '@tanstack/react-query'
import { EmptyState } from '@/components/EmptyState'
import { Loading } from '@/components/Loading'
import { WaitingOnYou } from '@/home/WaitingOnYou'
import { HomeSection } from '@/home/HomeSection'
import { runsQuery } from '@/lib/runQueries'
import { inboxQuery, workItemsQuery } from '@/lib/workItemQueries'
import { RunsTable } from '@/runs/RunsTable'
import { RunnersToSignIn } from '@/inbox/RunnersToSignIn'
import { Page } from '@/shell/Page'
import { WorkItemsTable } from '@/workItems/WorkItemsTable'

export function HomePage() {
  const inboxData = useQuery(inboxQuery).data
  const inbox = inboxData?.items
  const runs = useQuery(runsQuery).data?.runs
  const workItems = useQuery(workItemsQuery).data?.workItems
  const active = runs?.filter((run) => isRunActive(run.status))

  return (
    <Page title="Home">
      <HomeSection title="Waiting on you" more={{ label: 'Inbox', link: { to: '/inbox' } }}>
        {inboxData && inboxData.runnersToSignIn.length > 0 && <RunnersToSignIn runners={inboxData.runnersToSignIn} />}
        {inbox ? <WaitingOnYou items={inbox} /> : <Loading lines={2} />}
      </HomeSection>
      <HomeSection title="Running" more={{ label: 'All Runs', link: { to: '/runs' } }}>
        {!active && <Loading lines={2} />}
        {active?.length === 0 && (
          <EmptyState title="Nothing is running">Label an issue, and its Flow starts Runs.</EmptyState>
        )}
        {active && active.length > 0 && <RunsTable runs={active} />}
      </HomeSection>
      <HomeSection title="Recent Work Items" more={{ label: 'All Work Items', link: { to: '/work-items' } }}>
        {!workItems && <Loading lines={2} />}
        {workItems?.length === 0 && (
          <EmptyState title="No Work Items yet">
            Label an issue in a Project&apos;s repository to create one.
          </EmptyState>
        )}
        {workItems && workItems.length > 0 && <WorkItemsTable workItems={workItems.slice(0, 5)} />}
      </HomeSection>
    </Page>
  )
}
