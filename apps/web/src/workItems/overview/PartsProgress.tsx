import type { Run, SplitProgress, WorkItemResponse } from '@loveseat/shared'
import { contributionOfRun } from '../phaseView'
import { PartItem } from './PartItem'
import { RunRow } from './RunRow'

/** A split Implement attempt: each Part with its Runs, then the Integrator's. `runs` are the attempt's, newest first. */
export function PartsProgress({
  data,
  runs,
  progress,
}: {
  data: WorkItemResponse
  runs: Run[]
  progress: SplitProgress
}) {
  const integratorRuns = runs.filter((run) => run.step === 'lead')
  return (
    <div className="flex flex-col gap-1.5">
      <h4 className="text-muted-foreground text-xs font-medium">Parts</h4>
      <ol aria-label="Parts" className="flex flex-col gap-2">
        {progress.parts.map((part) => {
          const ofPart = runs.filter((run) => run.step === 'panel' && run.part?.number === part.part.number)
          return (
            <PartItem
              key={part.part.number}
              progress={part}
              runs={ofPart}
              contribution={ofPart[0] && contributionOfRun(data, ofPart[0].id)}
              repo={data.workItem.repo}
              workItemKey={data.workItem.key}
            />
          )
        })}
      </ol>
      <h4 className="text-muted-foreground text-xs font-medium">Integrator</h4>
      {integratorRuns.length > 0 ? (
        <ul aria-label="Integrator Runs" className="flex flex-col gap-1.5">
          {integratorRuns.map((run) => (
            <li key={run.id}>
              <RunRow run={run} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-muted-foreground text-sm">Waits for every Part.</p>
      )}
    </div>
  )
}
