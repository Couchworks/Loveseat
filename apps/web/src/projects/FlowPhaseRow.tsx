import type {
  Agent,
  ConfigResponse,
  FinishContract,
  Level,
  Phase,
  ProjectPreviews,
  Runner,
  RunnerSource,
} from '@loveseat/shared'
import { VendorBadge } from '@/components/VendorBadge'
import { Badge } from '@/components/ui/Badge'
import { TableCell, TableRow } from '@/components/ui/Table'
import { patternNames } from '@/lib/flowWords'

function AgentLine({ agent, models }: { agent: Agent; models?: Record<Level, string> }) {
  return (
    <li className="flex flex-wrap items-center gap-1.5">
      <span title={agent.instructions}>{agent.name}</span>
      <Badge variant="outline">
        {agent.level}
        {models && ` · ${models[agent.level]}`}
      </Badge>
    </li>
  )
}

const finishOf = (contract: FinishContract) => {
  const fields = Object.keys(contract.example)
  return `${contract.outcomes.join(', ')}${fields.length > 0 ? ` with ${fields.join(', ')}` : ''}`
}

type RunsOn = { runner: Runner; source: RunnerSource } | null

const sourceNotes: Record<RunnerSource, string> = { pinned: 'pinned', project: 'default', site: 'site default' }

const showcaseNote = (previews: ProjectPreviews | undefined) => {
  if (previews === 'captures') return 'skipped without the artifacts Worker'
  if (previews === 'none') return 'skipped: this Project has no Preview'
  return 'skipped without the artifacts Worker or a Preview'
}

function RunnerCell({ phase, runsOn }: { phase: Phase; runsOn: RunsOn }) {
  if (!phase.lead) return <span className="text-muted-foreground">—</span>
  if (!runsOn) return <span className="text-muted-foreground">No Runner</span>
  return (
    <div className="flex flex-col items-start gap-1">
      <span>{runsOn.runner.name}</span>
      <span className="flex flex-wrap items-center gap-1">
        <VendorBadge vendor={runsOn.runner.vendor} />
        <span className="text-muted-foreground text-xs">{sourceNotes[runsOn.source]}</span>
      </span>
    </div>
  )
}

export function FlowPhaseRow({
  phase,
  models,
  runsOn,
  previews,
}: {
  phase: Phase
  models?: ConfigResponse['models']
  runsOn: RunsOn
  previews?: ProjectPreviews
}) {
  const levelModels = models?.[runsOn?.runner.vendor ?? 'claude']
  const notes = [
    phase.skippedOnSmallTrack && 'skipped on the small Track',
    phase.mayAsk && 'may ask',
    phase.key === 'review' && 'a fix loops back to Implement, twice at most',
    phase.key === 'integrate' && 'skipped when the pull request merges cleanly',
    phase.key === 'showcase' && showcaseNote(previews),
  ].filter(Boolean)
  return (
    <TableRow className="align-top">
      <TableCell className="font-medium">{phase.name}</TableCell>
      <TableCell>{patternNames[phase.pattern]}</TableCell>
      <TableCell>
        <RunnerCell phase={phase} runsOn={runsOn} />
      </TableCell>
      <TableCell>
        <ul className="flex flex-col gap-1">
          {phase.panel.map((agent) => (
            <AgentLine key={agent.name} agent={agent} models={levelModels} />
          ))}
          {phase.lead && <AgentLine agent={phase.lead} models={levelModels} />}
          {!phase.lead && <li className="text-muted-foreground">A User</li>}
        </ul>
      </TableCell>
      <TableCell>
        <Badge variant={phase.gate === 'approve' ? 'default' : 'secondary'}>{phase.gate}</Badge>
      </TableCell>
      <TableCell className="hidden font-mono text-xs whitespace-normal lg:table-cell">
        {phase.finish ? (
          <>
            {phase.finish.panel && <div>Panel: {finishOf(phase.finish.panel)}</div>}
            <div>
              {phase.finish.panel && 'Lead: '}
              {finishOf(phase.finish.lead)}
            </div>
          </>
        ) : (
          'accept, or send back'
        )}
      </TableCell>
      <TableCell className="text-muted-foreground hidden text-xs whitespace-normal md:table-cell">
        {notes.join('; ')}
      </TableCell>
    </TableRow>
  )
}
