import { reviewLoopCap, type WorkItemResponse } from '@sofa-lite/shared'
import { EmptyState } from '@/components/EmptyState'
import { FindingCard } from './FindingCard'

export function FindingsTab({ data }: { data: WorkItemResponse }) {
  const { findings } = data
  if (findings.length === 0) {
    return <EmptyState title="No Findings">The Reviewers raise them in the Review Phase.</EmptyState>
  }
  const loops = [...new Set(findings.map((finding) => finding.loop))]
  return (
    <div className="flex flex-col gap-6">
      {loops.map((loop) => (
        <section key={loop} aria-label={`Review loop ${loop}`} className="flex flex-col gap-2">
          <h2 className="font-medium">
            Review loop {loop}
            <span className="text-muted-foreground text-sm font-normal">
              {' '}
              · {loop === 0 ? 'the first Review' : `after fix round ${loop}`}
            </span>
          </h2>
          <ul aria-label={`Findings of loop ${loop}`} className="flex flex-col gap-2">
            {findings
              .filter((finding) => finding.loop === loop)
              .map((finding) => (
                <FindingCard
                  key={finding.id}
                  finding={finding}
                  open={finding.decision === 'fix' && finding.loop >= reviewLoopCap}
                />
              ))}
          </ul>
        </section>
      ))}
    </div>
  )
}
