import type { WorkItem } from '@loveseat/shared'
import { RotateCcw } from 'lucide-react'
import { Problem } from '@/components/Problem'
import { Button } from '@/components/ui/Button'
import { useDecision, useDeciding } from '@/lib/useDecision'

export function RetryButton({ item }: { item: WorkItem }) {
  const retrying = useDecision('POST /api/work-items/:key/retry', item.key)
  const deciding = useDeciding(item.key)
  return (
    <div className="flex flex-col gap-2">
      <Button className="self-start" disabled={deciding} onClick={() => retrying.mutate(undefined)}>
        <RotateCcw data-icon="inline-start" />
        Retry
      </Button>
      <Problem error={retrying.error} />
    </div>
  )
}
