import type { PhaseRun, WorkItemResponse } from '@loveseat/shared'
import { Badge } from '@/components/ui/Badge'
import { phaseRunLooks } from '@/lib/flowWords'
import { ContributionView } from '../ContributionView'
import { attachmentsOfRun, contributionOfRun, partsOfAttempt, runsOfPhaseRun } from '../phaseView'
import { PartsProgress } from './PartsProgress'
import { PersonaOfAttempt } from './PersonaOfAttempt'
import { RunRow } from './RunRow'
import { SkillOfAttempt } from './SkillOfAttempt'

const stepNames = { panel: 'Panel', lead: 'Lead' }

export function PhaseAttempt({
  data,
  phaseRun,
  showHeading,
  latest,
}: {
  data: WorkItemResponse
  phaseRun: PhaseRun
  showHeading: boolean
  latest: boolean
}) {
  const runs = runsOfPhaseRun(data, phaseRun.id)
  const steps = (['panel', 'lead'] as const).filter((step) => runs.some((run) => (run.step ?? 'lead') === step))
  const lead = runs.filter((run) => run.step !== 'panel').at(-1)
  const leadContribution = lead && contributionOfRun(data, lead.id)
  const { label, variant } = phaseRunLooks[phaseRun.status]
  const parts = partsOfAttempt(data, phaseRun)
  return (
    <div className="flex flex-col gap-2">
      {showHeading && (
        <p className="flex flex-wrap items-center gap-2 text-sm">
          <span className="font-medium">Attempt {phaseRun.attempt}</span>
          {(phaseRun.phase === 'implement' || phaseRun.phase === 'review') && phaseRun.loop > 0 && (
            <span className="text-muted-foreground">loop {phaseRun.loop}</span>
          )}
          <Badge variant={variant}>{label}</Badge>
          {phaseRun.decidedBy && <span className="text-muted-foreground text-xs">by {phaseRun.decidedBy}</span>}
        </p>
      )}
      {phaseRun.note && (
        <p className="text-muted-foreground border-l-2 pl-3 text-sm whitespace-pre-wrap">
          {phaseRun.note}
          {phaseRun.noteBy && ` — ${phaseRun.noteBy}`}
        </p>
      )}
      <SkillOfAttempt phaseRun={phaseRun} />
      <PersonaOfAttempt phaseRun={phaseRun} />
      {phaseRun.status === 'running' && runs.length === 0 && <p className="text-muted-foreground text-sm">Starting.</p>}
      {parts && <PartsProgress data={data} runs={runs} progress={parts} />}
      {!parts &&
        steps.map((step) => (
          <div key={step} className="flex flex-col gap-1.5">
            {steps.length > 1 && <h4 className="text-muted-foreground text-xs font-medium">{stepNames[step]}</h4>}
            <ul aria-label={`${stepNames[step]} Runs`} className="flex flex-col gap-1.5">
              {runs
                .filter((run) => (run.step ?? 'lead') === step)
                .map((run) => (
                  <li key={run.id}>
                    <RunRow run={run} />
                  </li>
                ))}
            </ul>
          </div>
        ))}
      {leadContribution && (
        <ContributionView
          contribution={leadContribution}
          attachments={attachmentsOfRun(data, leadContribution.runId)}
          open={latest}
        />
      )}
    </div>
  )
}
