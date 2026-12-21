import { isRunActive } from '@loveseat/shared'
import type { RunEventSource } from '@/lib/transport'
import type { SampleStore } from './types'

const batchSize = 4
const batchDelayMs = 120

type Listener = (message: MessageEvent<string>) => void

/**
 * A Run's event stream from the sample: its stored events in a few batches, so the transcript fills as it would
 * live. A finished Run then ends the stream; an active one stays open, as the manager's does while it waits.
 */
export class SampleEventSource implements RunEventSource {
  private listeners = new Map<string, Listener[]>()
  private timers: ReturnType<typeof setTimeout>[] = []

  constructor(store: SampleStore, runId: number) {
    const events = store.events.get(runId) ?? []
    const run = store.runs.find((one) => one.id === runId)
    const batches = Math.ceil(events.length / batchSize)
    for (let batch = 0; batch < batches; batch++) {
      this.later((batch + 1) * batchDelayMs, () => {
        for (const event of events.slice(batch * batchSize, (batch + 1) * batchSize)) {
          this.dispatch('entry', JSON.stringify(event))
        }
      })
    }
    if (run && !isRunActive(run.status)) this.later((batches + 1) * batchDelayMs, () => this.dispatch('end', ''))
  }

  addEventListener(type: string, listener: Listener) {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), listener])
  }

  close() {
    for (const timer of this.timers) clearTimeout(timer)
    this.timers = []
  }

  private later(delay: number, act: () => void) {
    this.timers.push(setTimeout(act, delay))
  }

  private dispatch(type: string, data: string) {
    for (const listener of this.listeners.get(type) ?? []) listener(new MessageEvent(type, { data }))
  }
}
