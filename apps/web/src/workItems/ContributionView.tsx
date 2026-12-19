import type { Contribution } from '@sofa-lite/shared'
import { Link } from '@tanstack/react-router'
import { Markdown } from '@/components/Markdown'
import { Badge } from '@/components/ui/Badge'
import { momentOf } from '@/lib/format'

export function ContributionView({ contribution, open = true }: { contribution: Contribution; open?: boolean }) {
  return (
    <details open={open} className="group rounded-lg border">
      <summary className="flex cursor-pointer list-none flex-wrap items-center gap-2 px-3 py-2 text-sm [&::-webkit-details-marker]:hidden">
        <span className="font-medium">Contribution of the {contribution.role ?? 'Run'}</span>
        <Badge variant={contribution.outcome === 'blocked' ? 'destructive' : 'outline'}>{contribution.outcome}</Badge>
        <span className="text-muted-foreground ml-auto text-xs">
          <Link
            to="/runs/$runId"
            params={{ runId: String(contribution.runId) }}
            className="underline-offset-4 hover:underline"
          >
            Run {contribution.runId}
          </Link>{' '}
          · {momentOf(contribution.createdAt)}
        </span>
      </summary>
      <div className="border-t px-3 py-2">
        <Markdown>{contribution.markdown}</Markdown>
      </div>
    </details>
  )
}
