import { skippedForSkill, type WorkItemResponse } from '@loveseat/shared'
import { Badge } from '@/components/ui/Badge'
import { phaseRunLooks } from '@/lib/flowWords'
import { RunAgainButton } from '../actions/RunAgainButton'
import type { PhaseView } from '../phaseView'
import { PhaseAttempt } from './PhaseAttempt'

const dots = {
  now: 'bg-primary ring-primary/30 ring-4',
  done: 'bg-foreground/60',
  skipped: 'bg-background border-muted-foreground border border-dashed',
  ahead: 'bg-muted border',
}

export function PhaseSection({ data, view }: { data: WorkItemResponse; view: PhaseView }) {
  const { phase, attempts, latest, current } = view
  const skipped = latest?.status === 'skipped'
  const dot = current ? dots.now : skipped ? dots.skipped : latest ? dots.done : dots.ahead
  const status = latest && phaseRunLooks[latest.status]
  const noRunForSkill = data.workItem.kind === 'skill' && skippedForSkill.includes(phase.key)
  const canRunAgain = latest && data.workItem.status !== 'closed' && !noRunForSkill
  return (
    <li aria-label={`${phase.name} Phase`} className="relative flex flex-col gap-2 pb-6 pl-6">
      <span aria-hidden className={`absolute top-1.5 -left-[5px] size-2.5 rounded-full ${dot}`} />
      <h3 className="flex flex-wrap items-center gap-2 font-medium">
        <span className={latest ? '' : 'text-muted-foreground'}>{phase.name}</span>
        {current && <Badge>now</Badge>}
        {status && !current && <Badge variant={status.variant}>{status.label}</Badge>}
        <span className="text-muted-foreground text-xs font-normal">
          Gate: {phase.pattern === 'human' ? 'a User validates' : phase.gate === 'approve' ? 'approve' : 'auto'}
        </span>
        {canRunAgain && (
          <span className="ml-auto">
            <RunAgainButton item={data.workItem} phase={phase} />
          </span>
        )}
      </h3>
      {skipped && <p className="text-muted-foreground text-sm">Skipped: {latest.skippedReason}</p>}
      {!latest && (
        <p className="text-muted-foreground text-sm">
          {current && data.workItem.status === 'waiting_blocker'
            ? 'Starts once its blockers clear.'
            : 'Not reached yet.'}
        </p>
      )}
      {phase.pattern === 'human' && attempts.length > 0 && (
        <p className="text-muted-foreground text-sm">No Runs: a User accepts the work, or sends it back.</p>
      )}
      {attempts.map((phaseRun, position) => (
        <PhaseAttempt
          key={phaseRun.id}
          data={data}
          phaseRun={phaseRun}
          showHeading={attempts.length > 1}
          latest={position === attempts.length - 1}
        />
      ))}
    </li>
  )
}
