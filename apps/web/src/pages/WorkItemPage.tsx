import type { WorkItemResponse } from '@sofa-lite/shared'
import { useQuery } from '@tanstack/react-query'
import { Loading } from '@/components/Loading'
import { Problem } from '@/components/Problem'
import { workItemQuery } from '@/lib/workItemQueries'
import { Page } from '@/shell/Page'
import { FindingsTab } from '@/workItems/tabs/FindingsTab'
import { PlanTab } from '@/workItems/tabs/PlanTab'
import { PullRequestTab } from '@/workItems/tabs/PullRequestTab'
import { QuestionsList } from '@/workItems/tabs/QuestionsList'
import { SpecTab } from '@/workItems/tabs/SpecTab'
import { ValidationTab } from '@/workItems/tabs/ValidationTab'
import { WaitBanner } from '@/workItems/WaitBanner'
import { WorkItemHeader } from '@/workItems/WorkItemHeader'
import { WorkItemOverview } from '@/workItems/WorkItemOverview'
import { WorkItemTabs, type WorkItemTab } from '@/workItems/WorkItemTabs'

const tabViews: Record<WorkItemTab, (props: { data: WorkItemResponse }) => React.ReactNode> = {
  overview: WorkItemOverview,
  spec: SpecTab,
  plan: PlanTab,
  findings: FindingsTab,
  'pull-request': PullRequestTab,
  validation: ValidationTab,
  questions: ({ data }) => <QuestionsList questions={data.questions} />,
}

export function WorkItemPage({ workItemKey, tab }: { workItemKey: string; tab: WorkItemTab }) {
  const { data, isPending, error } = useQuery(workItemQuery(workItemKey))
  const TabView = tabViews[tab]
  return (
    <Page title={workItemKey} crumbs={[{ label: 'Work Items', link: { to: '/work-items' } }]}>
      {isPending && <Loading lines={6} />}
      <Problem error={error} />
      {data && (
        <>
          <WorkItemHeader item={data.workItem} />
          <WaitBanner data={data} />
          <WorkItemTabs data={data} current={tab} />
          <TabView data={data} />
        </>
      )}
    </Page>
  )
}
