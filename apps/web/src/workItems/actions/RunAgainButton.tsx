import type { Phase, WorkItem } from '@sofa-lite/shared'
import { Play } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { useDecision } from '@/lib/useDecision'

export function RunAgainButton({ item, phase }: { item: WorkItem; phase: Phase }) {
  const running = useDecision('POST /api/work-items/:key/run-again', item.key)
  const confirmAndRun = () => {
    const stops = item.status === 'done' ? '' : ' It stops what the Work Item is doing now.'
    if (window.confirm(`Run the ${phase.name} of ${item.key} again?${stops}`)) running.mutate({ phase: phase.key })
  }
  return (
    <Button
      variant="ghost"
      size="sm"
      disabled={running.isPending}
      onClick={confirmAndRun}
      title={running.error instanceof Error ? running.error.message : undefined}
    >
      <Play data-icon="inline-start" />
      Run again
    </Button>
  )
}
