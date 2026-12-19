import type { Run } from '@sofa-lite/shared'
import { Link } from '@tanstack/react-router'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/Table'
import { costOf, durationBetween, momentOf } from '@/lib/format'
import { RunStatusBadge } from './RunStatusBadge'

export function RunsTable({ runs, showPrompt = true }: { runs: Run[]; showPrompt?: boolean }) {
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
          {runs.map((run) => (
            <TableRow key={run.id}>
              <TableCell className="max-w-64">
                <Link
                  to="/runs/$runId"
                  params={{ runId: String(run.id) }}
                  className="flex flex-col underline-offset-4 hover:underline"
                >
                  <span className="font-medium">Run {run.id}</span>
                  {showPrompt && (
                    <span className="text-muted-foreground truncate text-xs">
                      {run.workItemKey ? `on ${run.workItemKey}` : run.prompt}
                    </span>
                  )}
                </Link>
              </TableCell>
              <TableCell>
                <RunStatusBadge status={run.status} />
              </TableCell>
              <TableCell>
                <span className="font-mono text-xs">{run.repo}</span>
                {run.branch && <span className="text-muted-foreground block font-mono text-xs">{run.branch}</span>}
              </TableCell>
              <TableCell className="hidden md:table-cell">{run.runnerName ?? '—'}</TableCell>
              <TableCell className="hidden whitespace-nowrap md:table-cell">
                {run.startedAt ? momentOf(run.startedAt) : '—'}
              </TableCell>
              <TableCell className="hidden tabular-nums sm:table-cell">
                {durationBetween(run.startedAt, run.endedAt) ?? '—'}
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {run.costUsd !== null ? costOf(run.costUsd) : '—'}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}
