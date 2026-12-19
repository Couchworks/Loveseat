import type { RunStatus } from '@sofa-lite/shared'
import { LoaderCircle } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'

const looks: Record<RunStatus, { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline' }> = {
  queued: { label: 'Queued', variant: 'outline' },
  running: { label: 'Running', variant: 'default' },
  succeeded: { label: 'Succeeded', variant: 'secondary' },
  failed: { label: 'Failed', variant: 'destructive' },
  cancelled: { label: 'Cancelled', variant: 'outline' },
}

export function RunStatusBadge({ status }: { status: RunStatus }) {
  const { label, variant } = looks[status]
  return (
    <Badge variant={variant}>
      {status === 'running' && <LoaderCircle className="animate-spin" />}
      {label}
    </Badge>
  )
}
