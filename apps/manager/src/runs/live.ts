import type { RunStreamMessage } from '@sofa-lite/shared'

type Listener = (message: RunStreamMessage) => void

export function createLive() {
  const listeners = new Map<number, Set<Listener>>()
  return {
    subscribe(runId: number, listener: Listener) {
      const forRun = listeners.get(runId) ?? new Set()
      forRun.add(listener)
      listeners.set(runId, forRun)
      return () => {
        forRun.delete(listener)
        if (forRun.size === 0) listeners.delete(runId)
      }
    },
    publish(runId: number, message: RunStreamMessage) {
      for (const listener of listeners.get(runId) ?? []) listener(message)
    },
  }
}

export type Live = ReturnType<typeof createLive>
