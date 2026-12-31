import { defaultFlow, type PhaseKey, type Project } from '@loveseat/shared'
import { useQuery } from '@tanstack/react-query'
import { Table, TableBody, TableHead, TableHeader, TableRow } from '@/components/ui/Table'
import { configQuery } from '@/lib/queries'
import { runnersQuery } from '@/lib/runnerQueries'
import { FlowPhaseRow } from './FlowPhaseRow'

export function FlowView({ project }: { project?: Project }) {
  const models = useQuery(configQuery).data?.models
  const runners = useQuery(runnersQuery).data?.runners ?? []
  const runnerOf = (key: PhaseKey) => {
    const pinned = (project?.phaseRunners as Partial<Record<PhaseKey, number>> | undefined)?.[key]
    const runner = runners.find((candidate) => candidate.id === (pinned ?? project?.defaultRunnerId))
    return runner ? { runner, pinned: pinned !== undefined } : null
  }
  return (
    <section aria-labelledby="flow" className="flex flex-col gap-3">
      <div>
        <h2 id="flow" className="font-medium">
          Flow
        </h2>
        <p className="text-muted-foreground text-sm">
          The Phases every Work Item goes through, who works in each and on which Runner. Every Project has this Flow;
          only its Runners per Phase can be changed.
        </p>
      </div>
      <div className="overflow-hidden rounded-lg border">
        <Table aria-label="Flow">
          <TableHeader>
            <TableRow>
              <TableHead>Phase</TableHead>
              <TableHead>Pattern</TableHead>
              <TableHead>Runner</TableHead>
              <TableHead>Agents and models</TableHead>
              <TableHead>Gate</TableHead>
              <TableHead className="hidden lg:table-cell">Finish</TableHead>
              <TableHead className="hidden md:table-cell">Notes</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {defaultFlow.map((phase) => (
              <FlowPhaseRow
                key={phase.key}
                phase={phase}
                models={models}
                runsOn={runnerOf(phase.key)}
                previews={project?.previews}
              />
            ))}
          </TableBody>
        </Table>
      </div>
    </section>
  )
}
