import type { Run } from '@loveseat/shared'
import { Link } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { VendorBadge } from '@/components/VendorBadge'
import { costOf, countOf, durationBetween, momentOf } from '@/lib/format'
import { runRoleLabel } from '@/lib/runName'
import { RunStatusBadge } from './RunStatusBadge'

export function RunFacts({ run }: { run: Run }) {
  const facts: [string, ReactNode][] = [
    ['Status', <RunStatusBadge key="status" status={run.status} />],
    ...(run.workItemKey
      ? ([
          [
            'Work Item',
            <Link
              key="work-item"
              to="/work-items/$workItemKey"
              params={{ workItemKey: run.workItemKey }}
              className="font-mono text-xs underline-offset-4 hover:underline"
            >
              {run.workItemKey}
            </Link>,
          ],
        ] as [string, ReactNode][])
      : []),
    ...(run.role ? ([['Role', runRoleLabel(run)]] as [string, ReactNode][]) : []),
    ['Runner', run.runnerName ?? 'deleted'],
    ['Repo', <span className="font-mono text-xs break-all">{run.repo}</span>],
    ['Branch', <span className="font-mono text-xs break-all">{run.branch || 'default'}</span>],
    [
      'Model',
      <span key="model" className="flex flex-wrap items-center gap-1.5">
        <VendorBadge vendor={run.vendor} />
        <span className="font-mono text-xs">{run.model}</span>
        {run.effort && <span className="text-muted-foreground text-xs">{run.effort} effort</span>}
      </span>,
    ],
    ['Queued', momentOf(run.createdAt)],
    ['Started', run.startedAt ? momentOf(run.startedAt) : '—'],
    ['Ended', run.endedAt ? momentOf(run.endedAt) : '—'],
    ['Took', durationBetween(run.startedAt, run.endedAt) ?? '—'],
    ['Exit code', run.exitCode ?? '—'],
    ['Cost', run.costUsd !== null ? costOf(run.costUsd) : '—'],
    [
      'Tokens',
      run.inputTokens !== null ? `${countOf(run.inputTokens)} in · ${countOf(run.outputTokens ?? 0)} out` : '—',
    ],
  ]
  return (
    <dl aria-label="About the Run" className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-1.5 text-sm">
      {facts.map(([term, value]) => (
        <div key={term} className="contents">
          <dt className="text-muted-foreground">{term}</dt>
          <dd className="min-w-0">{value}</dd>
        </div>
      ))}
    </dl>
  )
}
