import type { RunEvent, TranscriptEntry } from '@sofa-lite/shared'

type ToolResult = Extract<TranscriptEntry, { kind: 'tool_result' }>
export type TranscriptItem = { event: RunEvent; result: ToolResult | null }

export function pairResults(events: RunEvent[]): TranscriptItem[] {
  const calls = new Set(events.flatMap(({ entry }) => (entry.kind === 'tool_call' ? [entry.id] : [])))
  const results = new Map(
    events.flatMap(({ entry }) => (entry.kind === 'tool_result' ? [[entry.toolUseId, entry] as const] : [])),
  )
  return events
    .filter(({ entry }) => entry.kind !== 'tool_result' || !calls.has(entry.toolUseId))
    .map((event) => ({
      event,
      result: event.entry.kind === 'tool_call' ? (results.get(event.entry.id) ?? null) : null,
    }))
}
