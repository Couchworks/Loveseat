import { defaultFlow } from '@sofa-lite/shared'
import { useQuery } from '@tanstack/react-query'
import { Table, TableBody, TableHead, TableHeader, TableRow } from '@/components/ui/Table'
import { configQuery } from '@/lib/queries'
import { FlowPhaseRow } from './FlowPhaseRow'

export function FlowView() {
  const models = useQuery(configQuery).data?.models
  return (
    <section aria-labelledby="flow" className="flex flex-col gap-3">
      <div>
        <h2 id="flow" className="font-medium">
          Flow
        </h2>
        <p className="text-muted-foreground text-sm">
          The Phases every Work Item goes through, and who works in each. Every Project has this Flow; it can&apos;t be
          edited yet.
        </p>
      </div>
      <div className="overflow-hidden rounded-lg border">
        <Table aria-label="Flow">
          <TableHeader>
            <TableRow>
              <TableHead>Phase</TableHead>
              <TableHead>Pattern</TableHead>
              <TableHead>Agents and models</TableHead>
              <TableHead>Gate</TableHead>
              <TableHead className="hidden lg:table-cell">Finish</TableHead>
              <TableHead className="hidden md:table-cell">Notes</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {defaultFlow.map((phase) => (
              <FlowPhaseRow key={phase.key} phase={phase} models={models} />
            ))}
          </TableBody>
        </Table>
      </div>
    </section>
  )
}
