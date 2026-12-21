import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { SampleEventSource } from './eventSource'
import { createSampleStore } from './store'

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

function listen(source: SampleEventSource) {
  const heard: string[] = []
  source.addEventListener('entry', (message) => heard.push(`entry ${JSON.parse(message.data).seq}`))
  source.addEventListener('end', () => heard.push('end'))
  return heard
}

it('replays a finished Run in order and ends; an active Run stays open; a closed source goes quiet', () => {
  const store = createSampleStore()
  const finished = store.runs.find((run) => run.status === 'succeeded' && (store.events.get(run.id)?.length ?? 0) > 4)!
  const running = store.runs.find((run) => run.status === 'running')!

  const ended = listen(new SampleEventSource(store, finished.id))
  const open = listen(new SampleEventSource(store, running.id))
  const closing = new SampleEventSource(store, finished.id)
  const closed = listen(closing)
  closing.close()
  vi.runAllTimers()

  const seqs = store.events.get(finished.id)!.map((event) => `entry ${event.seq}`)
  expect(ended).toEqual([...seqs, 'end'])
  expect(open.length).toBe(store.events.get(running.id)!.length)
  expect(open).not.toContain('end')
  expect(closed).toEqual([])
})
