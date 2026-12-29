import type { WorkItemResponse } from '@loveseat/shared'
import { EmptyState } from '@/components/EmptyState'
import { ContributionView } from '../ContributionView'
import { leadContributions } from '../phaseView'

export function SpecTab({ data }: { data: WorkItemResponse }) {
  const specs = leadContributions(data, 'spec')
  if (specs.length === 0) {
    const { kind, track } = data.workItem
    return (
      <EmptyState title="No spec">
        {kind === 'skill'
          ? 'A skill Work Item runs its skill instead of a Spec.'
          : track === 'small'
            ? 'The small Track skips the Spec.'
            : 'The Lead writes it in the Spec Phase.'}
      </EmptyState>
    )
  }
  return (
    <div className="flex flex-col gap-3">
      {specs.map(({ phaseRun, contribution }, position) => (
        <div key={contribution.id} className="flex flex-col gap-1">
          {specs.length > 1 && (
            <p className="text-muted-foreground text-xs">
              Attempt {phaseRun.attempt}
              {position > 0 && `, ${phaseRun.status.replace('_', ' ')}`}
            </p>
          )}
          <ContributionView contribution={contribution} open={position === 0} />
        </div>
      ))}
    </div>
  )
}
