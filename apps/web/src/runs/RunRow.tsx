import type { Run } from '@loveseat/shared'
import { Link } from '@tanstack/react-router'
import { TableCell, TableRow } from '@/components/ui/Table'
import { costOf, durationBetween, momentOf } from '@/lib/format'
import { RunStatusBadge } from './RunStatusBadge'

export function RunRow({ run, subtitle }: { run: Run; subtitle?: string | null }) {
  return (
    <TableRow>
      <TableCell className="max-w-64">
        <Link
          to="/runs/$runId"
          params={{ runId: String(run.id) }}
          className="flex flex-col underline-offset-4 hover:underline"
        >
          <span className="font-medium">Run {run.id}</span>
          {subtitle && (
            <span title={subtitle} className="text-muted-foreground truncate text-xs">
              {subtitle}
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
      <TableCell className="text-right tabular-nums">{run.costUsd !== null ? costOf(run.costUsd) : '—'}</TableCell>
    </TableRow>
  )
}
