import type { Vendor } from '@sofa-lite/shared'
import { randomUUID } from 'node:crypto'

/** Where each vendor's agent keeps its sign-in and settings, and so where a subscription volume is mounted. */
export const homeOf: Record<Vendor, string> = { claude: '/claude', codex: '/codex' }

export const newVolumeName = (vendor: Vendor) => `sofa-lite-${vendor}-${randomUUID().slice(0, 8)}`

const signInOf: Record<Vendor, string> = { claude: 'claude auth login', codex: 'codex login --device-auth' }

export const signInCommandOf = (vendor: Vendor, volumeName: string, image: string) =>
  `docker run -it --rm -v ${volumeName}:${homeOf[vendor]} ${image} ${signInOf[vendor]}`
