import type { Contribution } from '@sofa-lite/shared'
import { Link } from '@tanstack/react-router'
import { Markdown } from '@/components/Markdown'
import { Badge } from '@/components/ui/Badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card'
import { momentOf } from '@/lib/format'

export function LatestContribution({ contribution }: { contribution: Contribution | undefined }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          Latest Contribution
          {contribution && (
            <Badge variant={contribution.outcome === 'done' ? 'secondary' : 'destructive'}>
              {contribution.outcome === 'done' ? 'Done' : 'Blocked'}
            </Badge>
          )}
        </CardTitle>
        <CardDescription>
          {contribution ? (
            <>
              From{' '}
              <Link
                to="/runs/$runId"
                params={{ runId: String(contribution.runId) }}
                className="underline-offset-4 hover:underline"
              >
                Run {contribution.runId}
              </Link>{' '}
              on {momentOf(contribution.createdAt)}
            </>
          ) : (
            'What the last Run that finished wrote. No Run has finished yet.'
          )}
        </CardDescription>
      </CardHeader>
      {contribution && (
        <CardContent>
          <Markdown>{contribution.markdown}</Markdown>
        </CardContent>
      )}
    </Card>
  )
}
