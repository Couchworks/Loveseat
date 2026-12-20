import type { WorkItemStatus } from '@loveseat/shared'
import { LoaderCircle } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { statusLooks } from '@/lib/flowWords'

export function WorkItemStatusBadge({ status }: { status: WorkItemStatus }) {
  const { label, variant } = statusLooks[status]
  return (
    <Badge variant={variant}>
      {status === 'running' && <LoaderCircle className="animate-spin" />}
      {label}
    </Badge>
  )
}
