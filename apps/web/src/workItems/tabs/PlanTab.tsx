import { numberedParts, type WorkItemResponse } from '@loveseat/shared'
import { EmptyState } from '@/components/EmptyState'
import { Collapsible } from '@/runs/transcript/Collapsible'
import { ContributionView } from '../ContributionView'
import { contributionsOfPhaseRun, leadContributions } from '../phaseView'
import { PlanParts } from './PlanParts'

export function PlanTab({ data }: { data: WorkItemResponse }) {
  const syntheses = leadContributions(data, 'plan')
  if (syntheses.length === 0) {
    const { kind, track } = data.workItem
    return (
      <EmptyState title="No plan">
        {kind === 'skill'
          ? 'A skill Work Item runs its skill instead of a Plan.'
          : track === 'small'
            ? 'The small Track skips the Plan.'
            : 'Three Planners write plans, and the Lead synthesises them.'}
      </EmptyState>
    )
  }
  return (
    <div className="flex flex-col gap-6">
      {syntheses.map(({ phaseRun, contribution }, position) => {
        const plans = contributionsOfPhaseRun(data, phaseRun.id).filter((one) => one.role !== contribution.role)
        const parts = numberedParts(contribution.fields)
        return (
          <section
            key={contribution.id}
            aria-label={`Plan, attempt ${phaseRun.attempt}`}
            className="flex flex-col gap-2"
          >
            <h2 className="font-medium">
              Synthesis
              {syntheses.length > 1 && <span className="text-muted-foreground">, attempt {phaseRun.attempt}</span>}
            </h2>
            {parts && <PlanParts parts={parts} />}
            <ContributionView contribution={contribution} open={position === 0} />
            {plans.length > 0 && (
              <Collapsible summary={<span>The Planners&apos; {plans.length} plans it weighed</span>}>
                {plans.map((plan) => (
                  <ContributionView key={plan.id} contribution={plan} open={false} />
                ))}
              </Collapsible>
            )}
          </section>
        )
      })}
    </div>
  )
}
