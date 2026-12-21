// The sample build's stand-in for src/lib/transport.ts, swapped in by vite.config.ts: no request leaves the browser.
import type * as real from '@/lib/transport'
import { SampleEventSource } from './eventSource'
import { respond } from './respond'
import { createSampleStore } from './store'

const store = createSampleStore()

export type { RunEventSource } from '@/lib/transport'

export const send: typeof real.send = (url, init) => respond(store, String(url), init)

export const openEventSource: typeof real.openEventSource = (url) =>
  new SampleEventSource(store, Number(url.match(/\/api\/runs\/(\d+)\/events/)?.[1]))
