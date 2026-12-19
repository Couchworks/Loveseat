import type { WorkItemResponse } from '@sofa-lite/shared'
import { EmptyState } from '@/components/EmptyState'
import { RunsTable } from '@/runs/RunsTable'
import { LatestContribution } from './LatestContribution'

export function WorkItemOverview({ data }: { data: WorkItemResponse }) {
  return (
    <div className="flex flex-col gap-6">
      <LatestContribution contribution={data.contributions.at(-1)} />
      <section aria-labelledby="work-item-runs" className="flex flex-col gap-3">
        <h2 id="work-item-runs" className="font-medium">
          Runs
        </h2>
        {data.runs.length === 0 ? (
          <EmptyState title="No Runs yet">Start one with Run: the agent reads the issue and works on it.</EmptyState>
        ) : (
          <RunsTable runs={data.runs} showPrompt={false} />
        )}
      </section>
    </div>
  )
}
