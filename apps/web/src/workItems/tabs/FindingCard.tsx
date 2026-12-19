import type { Finding } from '@sofa-lite/shared'
import { Link } from '@tanstack/react-router'
import { Markdown } from '@/components/Markdown'
import { Badge } from '@/components/ui/Badge'

const severityVariant = { high: 'destructive', medium: 'default', low: 'outline' } as const

export function FindingCard({ finding, open }: { finding: Finding; open: boolean }) {
  return (
    <li className="flex flex-col gap-1.5 rounded-lg border p-3 text-sm">
      <p className="flex flex-wrap items-center gap-2 font-medium">
        <span>
          Finding {finding.id}: {finding.title}
        </span>
        <Badge variant={severityVariant[finding.severity]}>{finding.severity}</Badge>
      </p>
      <span className="text-muted-foreground text-xs">
        Raised by the {finding.raisedBy} in{' '}
        <Link
          to="/runs/$runId"
          params={{ runId: String(finding.runId) }}
          className="underline-offset-4 hover:underline"
        >
          Run {finding.runId}
        </Link>
        {finding.file && (
          <>
            {' · '}
            <span className="font-mono">
              {finding.file}
              {finding.line && `:${finding.line}`}
            </span>
          </>
        )}
      </span>
      <Markdown>{finding.body}</Markdown>
      <div className="flex flex-col gap-1 border-l-2 pl-3">
        <span className="flex flex-wrap items-center gap-2">
          <Badge variant={finding.decision === 'fix' ? 'destructive' : finding.decision ? 'secondary' : 'outline'}>
            {finding.decision ?? 'undecided'}
          </Badge>
          {open && <Badge variant="destructive">open: the Review loops ran out</Badge>}
        </span>
        {finding.reason && <span>{finding.reason}</span>}
      </div>
    </li>
  )
}
