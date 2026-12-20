import type { RunStreamMessage } from '@loveseat/shared'
import type { Context } from 'hono'
import { streamSSE } from 'hono/streaming'
import type { Db } from '../db/index.ts'
import type { Live } from './live.ts'
import { isActive } from './status.ts'
import { findRun, listEvents } from './store.ts'

// Replays the stored events, then streams live ones. Subscribing before the replay and skipping seen
// sequence numbers means no event is lost or sent twice between the two.
export function streamRunEvents(c: Context, db: Db, live: Live, runId: number) {
  const resumeAfter = Number(c.req.header('last-event-id') ?? -1)
  // nginx-style proxies buffer responses unless told not to; Traefik (Pangolin) streams them already.
  c.header('X-Accel-Buffering', 'no')

  return streamSSE(c, async (stream) => {
    const pending: RunStreamMessage[] = []
    let wake: (() => void) | null = null
    const unsubscribe = live.subscribe(runId, (message) => {
      pending.push(message)
      wake?.()
    })
    stream.onAbort(() => {
      unsubscribe()
      wake?.()
    })

    let lastSeq = Number.isInteger(resumeAfter) ? resumeAfter : -1
    const send = async (message: RunStreamMessage) => {
      if (message.type === 'status') {
        await stream.writeSSE({ event: 'status', data: JSON.stringify(message.run) })
        return !isActive(message.run.status)
      }
      if (message.event.seq <= lastSeq) return false
      lastSeq = message.event.seq
      await stream.writeSSE({ event: 'entry', id: String(lastSeq), data: JSON.stringify(message.event) })
      return false
    }

    for (const event of listEvents(db, runId, lastSeq)) await send({ type: 'entry', event })
    const run = findRun(db, runId)
    let ended = !run || (await send({ type: 'status', run }))
    if (ended) {
      for (const message of pending.splice(0)) if (message.type === 'entry') await send(message)
    }

    while (!ended && !stream.aborted) {
      if (pending.length === 0) await new Promise<void>((resolve) => (wake = resolve))
      for (const message of pending.splice(0)) ended = (await send(message)) || ended
    }

    if (!stream.aborted) await stream.writeSSE({ event: 'end', data: '' })
    unsubscribe()
  })
}
