import { partBranchOf, partsText, type Contribution, type PartProgress, type Run } from '@loveseat/shared'
import { LoaderCircle } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { partLooks } from '@/lib/flowWords'
import { ContributionView } from '../ContributionView'
import { RunRow } from './RunRow'

export function PartItem({
  progress,
  runs,
  contribution,
  repo,
  workItemKey,
}: {
  progress: PartProgress
  /** Newest first. */
  runs: Run[]
  /** Of its latest Run. */
  contribution: Contribution | undefined
  repo: string
  workItemKey: string
}) {
  const { part, status, waitingFor } = progress
  const { label, variant } = partLooks[status]
  const branch = partBranchOf(workItemKey, part.number)
  return (
    <li className="flex flex-col gap-1.5 rounded-lg border px-3 py-2">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <h5 className="font-medium">
          Part {part.number} · {part.title}
        </h5>
        <Badge variant={variant}>
          {status === 'running' && <LoaderCircle className="animate-spin" />}
          {status === 'waiting' ? `Waiting for ${partsText(waitingFor)}` : label}
        </Badge>
        {part.dependsOn.length > 0 && status !== 'waiting' && (
          <span className="text-muted-foreground text-xs">after {partsText(part.dependsOn)}</span>
        )}
      </div>
      {/* Before its Builder pushes, the branch may not be on GitHub yet. */}
      {status === 'done' ? (
        <a
          href={`https://github.com/${repo}/tree/${branch}`}
          className="font-mono text-xs break-all underline-offset-4 hover:underline"
        >
          {branch}
        </a>
      ) : (
        <span className="text-muted-foreground font-mono text-xs break-all">{branch}</span>
      )}
      {runs.length > 0 ? (
        <ul aria-label={`Runs of Part ${part.number}`} className="flex flex-col gap-1.5">
          {runs.map((run) => (
            <li key={run.id}>
              <RunRow run={run} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-muted-foreground text-xs">No Run yet.</p>
      )}
      {contribution && <ContributionView contribution={contribution} open={status === 'blocked'} />}
    </li>
  )
}
