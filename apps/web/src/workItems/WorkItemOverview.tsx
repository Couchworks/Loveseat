import type { WorkItemResponse } from '@sofa-lite/shared'
import { PhaseSection } from './overview/PhaseSection'
import { phaseViews } from './phaseView'

export function WorkItemOverview({ data }: { data: WorkItemResponse }) {
  return (
    <section aria-labelledby="phases" className="flex flex-col gap-4">
      <h2 id="phases" className="font-medium">
        Phases
      </h2>
      <ol className="ml-1.5 border-l">
        {phaseViews(data).map((view) => (
          <PhaseSection key={view.phase.key} data={data} view={view} />
        ))}
      </ol>
    </section>
  )
}
