import type { Run } from '@loveseat/shared'
import { Link } from '@tanstack/react-router'
import { ChevronRight } from 'lucide-react'
import { runRoleLabel } from '@/lib/runName'
import { vendorNames } from '@/lib/vendors'
import { RunStatusBadge } from '@/runs/RunStatusBadge'

export function RunRow({ run }: { run: Run }) {
  return (
    <Link
      to="/runs/$runId"
      params={{ runId: String(run.id) }}
      className="hover:bg-muted/50 flex flex-wrap items-center gap-2 rounded-lg border px-3 py-2 text-sm"
    >
      <span className="font-medium">{runRoleLabel(run) ?? 'A Run'}</span>
      <span className="text-muted-foreground">
        Run {run.id} · {vendorNames[run.vendor]} · {run.model}
        {run.effort && ` · ${run.effort} effort`}
      </span>
      <span className="ml-auto">
        <RunStatusBadge status={run.status} />
      </span>
      <ChevronRight aria-hidden className="text-muted-foreground size-4" />
    </Link>
  )
}
