import type { WorkItemResponse } from '@sofa-lite/shared'
import { ContributionView } from '@/workItems/ContributionView'
import { leadContributions } from '@/workItems/phaseView'
import { PlanTab } from '@/workItems/tabs/PlanTab'

/** What the Phase at its Gate produced, for the User to judge. */
export function GateOutput({ data }: { data: WorkItemResponse }) {
  const phase = data.workItem.phase
  if (phase === 'plan') return <PlanTab data={data} />
  const [latest] = leadContributions(data, phase)
  if (!latest) return null
  return <ContributionView contribution={latest.contribution} />
}
