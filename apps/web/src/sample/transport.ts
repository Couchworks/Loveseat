// The sample build's stand-in for src/lib/transport.ts, swapped in by vite.config.ts: no request leaves the browser.
import type * as real from '@/lib/transport'
import { SampleEventSource } from './eventSource'
import { respond } from './respond'
import { createSampleStore } from './store'

const store = createSampleStore()

export type { RunEventSource } from '@/lib/transport'

const accept = /\/api\/work-items\/[^/]+\/accept$/

export const send: typeof real.send = async (url, init) => {
  // Like GitHub's squash merge, so the Preview shows the button's Merging… state.
  if (init?.method === 'POST' && accept.test(String(url))) await new Promise((resolve) => setTimeout(resolve, 1500))
  return respond(store, String(url), init)
}

export const openEventSource: typeof real.openEventSource = (url) =>
  new SampleEventSource(store, Number(url.match(/\/api\/runs\/(\d+)\/events/)?.[1]))
