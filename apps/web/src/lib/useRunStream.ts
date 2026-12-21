import type { Run, RunEvent } from '@loveseat/shared'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { openEventSource } from '@/lib/transport'
import { activeRunsQuery, runQuery, runsQuery } from './runQueries'

// The server replays stored events and then streams live ones; on a reconnect EventSource sends
// Last-Event-ID, so the replay resumes after the last event this page has.
export function useRunStream(runId: number) {
  const queryClient = useQueryClient()
  const [events, setEvents] = useState<RunEvent[]>([])
  const [streaming, setStreaming] = useState(true)

  useEffect(() => {
    const source = openEventSource(`/api/runs/${runId}/events`)
    source.addEventListener('entry', (message) => {
      const event = JSON.parse(message.data) as RunEvent
      setEvents((seen) => (seen.some((known) => known.seq === event.seq) ? seen : [...seen, event]))
    })
    source.addEventListener('status', (message) => {
      const run = JSON.parse(message.data) as Run
      queryClient.setQueryData(runQuery(runId).queryKey, (known) => ({ run, attachments: known?.attachments ?? [] }))
      void queryClient.invalidateQueries({ queryKey: runsQuery.queryKey, exact: true })
      void queryClient.invalidateQueries({ queryKey: activeRunsQuery.queryKey, exact: true })
    })
    source.addEventListener('end', () => {
      source.close()
      void queryClient.invalidateQueries({ queryKey: runQuery(runId).queryKey })
      setStreaming(false)
    })
    return () => source.close()
  }, [runId, queryClient])

  return { events, streaming }
}
