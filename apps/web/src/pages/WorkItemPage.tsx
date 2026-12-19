import { isRunActive } from '@sofa-lite/shared'
import { useQuery } from '@tanstack/react-query'
import { Loading } from '@/components/Loading'
import { Problem } from '@/components/Problem'
import { workItemQuery } from '@/lib/workItemQueries'
import { Page } from '@/shell/Page'
import { QuestionsList } from '@/workItems/QuestionsList'
import { StartRunDialog } from '@/workItems/StartRunDialog'
import { WorkItemHeader } from '@/workItems/WorkItemHeader'
import { WorkItemOverview } from '@/workItems/WorkItemOverview'
import { WorkItemTabs, type WorkItemTab } from '@/workItems/WorkItemTabs'

export function WorkItemPage({ workItemKey, tab }: { workItemKey: string; tab: WorkItemTab }) {
  const { data, isPending, error } = useQuery(workItemQuery(workItemKey))
  const busy = data && (data.workItem.state === 'closed' || data.runs.some((run) => isRunActive(run.status)))
  return (
    <Page
      title={workItemKey}
      crumbs={[{ label: 'Work Items', link: { to: '/work-items' } }]}
      actions={data && <StartRunDialog item={data.workItem} disabled={Boolean(busy)} />}
    >
      {isPending && <Loading lines={6} />}
      <Problem error={error} />
      {data && (
        <>
          <WorkItemHeader item={data.workItem} />
          <WorkItemTabs workItemKey={workItemKey} current={tab} questionCount={data.questions.length} />
          {tab === 'overview' && <WorkItemOverview data={data} />}
          {tab === 'questions' && <QuestionsList questions={data.questions} />}
        </>
      )}
    </Page>
  )
}
