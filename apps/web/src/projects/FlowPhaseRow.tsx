import type { Agent, FinishContract, Level, Phase } from '@sofa-lite/shared'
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

export function FlowPhaseRow({ phase, models }: { phase: Phase; models?: Record<Level, string> }) {
  const notes = [
    phase.skippedOnSmallTrack && 'skipped on the small Track',
    phase.mayAsk && 'may ask',
    phase.key === 'review' && 'a fix loops back to Implement, twice at most',
    phase.key === 'integrate' && 'skipped when the pull request merges cleanly',
    phase.key === 'showcase' && 'skipped without the artifacts Worker or a Preview',
  ].filter(Boolean)
  return (
    <TableRow className="align-top">
      <TableCell className="font-medium">{phase.name}</TableCell>
      <TableCell>{patternNames[phase.pattern]}</TableCell>
      <TableCell>
        <ul className="flex flex-col gap-1">
          {phase.panel.map((agent) => (
            <AgentLine key={agent.name} agent={agent} models={models} />
          ))}
          {phase.lead && <AgentLine agent={phase.lead} models={models} />}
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
