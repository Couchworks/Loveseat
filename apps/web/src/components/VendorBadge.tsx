import type { Vendor } from '@sofa-lite/shared'
import { Badge } from '@/components/ui/Badge'
import { vendorNames } from '@/lib/vendors'

export function VendorBadge({ vendor }: { vendor: Vendor }) {
  return <Badge variant={vendor === 'codex' ? 'secondary' : 'outline'}>{vendorNames[vendor]}</Badge>
}
