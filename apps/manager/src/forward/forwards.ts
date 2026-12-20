import { randomBytes } from 'node:crypto'
import type { Vendor } from '@loveseat/shared'

/**
 * The forwarder tokens of the Runs under way. A token stands in for its Runner's API key inside the container and
 * works only while its Run runs, and only through the forwarder.
 */
export function createForwards() {
  const keys = new Map<string, { vendor: Vendor; apiKey: string }>()
  return {
    open(vendor: Vendor, apiKey: string) {
      const token = `loveseat_fwd_${randomBytes(32).toString('base64url')}`
      keys.set(token, { vendor, apiKey })
      return token
    },
    close: (token: string) => keys.delete(token),
    keyOf(token: string, vendor: Vendor) {
      const forward = keys.get(token)
      return forward?.vendor === vendor ? forward.apiKey : null
    },
  }
}

export type Forwards = ReturnType<typeof createForwards>
