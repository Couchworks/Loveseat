import type { Run } from '@loveseat/shared'
import { Fragment } from 'react'
import { Table, TableBody, TableHead, TableHeader, TableRow } from '@/components/ui/Table'
import { runRoleLabel } from '@/lib/runName'
import { groupRunsByWorkItem } from './groupRunsByWorkItem'
import { RunGroupRow } from './RunGroupRow'
import { RunRow } from './RunRow'

export function RunsTable({
  runs,
  showPrompt = true,
  groupByWorkItem = false,
}: {
  runs: Run[]
  showPrompt?: boolean
  groupByWorkItem?: boolean
}) {
  const subtitleOf = (run: Run) => {
    if (!showPrompt) return null
    if (!run.workItemKey) return run.prompt
    if (groupByWorkItem) return runRoleLabel(run)
    return `on ${run.workItemKey}${run.part ? ` · Part ${run.part.number}` : ''}`
  }
  return (
    <div className="overflow-hidden rounded-lg border">
      <Table aria-label="Runs">
        <TableHeader>
          <TableRow>
            <TableHead>Run</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Repo</TableHead>
            <TableHead className="hidden md:table-cell">Runner</TableHead>
            <TableHead className="hidden md:table-cell">Started</TableHead>
            <TableHead className="hidden sm:table-cell">Duration</TableHead>
            <TableHead className="text-right">Cost</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {groupByWorkItem
            ? groupRunsByWorkItem(runs).map((group) => (
                <Fragment key={group.workItemKey ?? ''}>
                  <RunGroupRow group={group} />
                  {group.runs.map((run) => (
                    <RunRow key={run.id} run={run} subtitle={subtitleOf(run)} />
                  ))}
                </Fragment>
              ))
            : runs.map((run) => <RunRow key={run.id} run={run} subtitle={subtitleOf(run)} />)}
        </TableBody>
      </Table>
    </div>
  )
}
