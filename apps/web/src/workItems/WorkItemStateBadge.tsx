import type { WorkItemState } from '@sofa-lite/shared'
import { LoaderCircle } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'

const looks: Record<WorkItemState, { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline' }> = {
  open: { label: 'Open', variant: 'outline' },
  running: { label: 'Running', variant: 'default' },
  waiting: { label: 'Waiting on you', variant: 'destructive' },
  done: { label: 'Done', variant: 'secondary' },
  closed: { label: 'Closed', variant: 'outline' },
}

export function WorkItemStateBadge({ state }: { state: WorkItemState }) {
  const { label, variant } = looks[state]
  return (
    <Badge variant={variant}>
      {state === 'running' && <LoaderCircle className="animate-spin" />}
      {label}
    </Badge>
  )
}
