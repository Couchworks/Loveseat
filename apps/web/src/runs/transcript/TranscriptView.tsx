import type { RunEvent } from '@sofa-lite/shared'
import { cn } from 'cn'
import { useEffect, useMemo, useRef } from 'react'
import { EntryView } from './EntryView'
import { pairResults } from './pairResults'

const accents: Partial<Record<RunEvent['entry']['kind'], string>> = {
  text: 'border-primary/60',
  result: 'border-transparent pl-0',
}

export function TranscriptView({ events, live }: { events: RunEvent[]; live: boolean }) {
  const items = useMemo(() => pairResults(events), [events])
  const end = useRef<HTMLLIElement>(null)

  useEffect(() => {
    const atTheBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 160
    if (live && atTheBottom) end.current?.scrollIntoView({ block: 'end' })
  }, [live, items.length])

  if (items.length === 0) {
    return (
      <p className="text-muted-foreground text-sm">
        {live ? 'Nothing yet: it fills as the Run goes.' : 'The Run left no transcript.'}
      </p>
    )
  }

  return (
    <ol aria-label="Transcript" className="flex flex-col gap-3">
      {items.map((item) => (
        <li key={item.event.seq} className={cn('min-w-0 border-l-2 pl-3', accents[item.event.entry.kind])}>
          <EntryView item={item} />
        </li>
      ))}
      <li ref={end} aria-hidden className="h-px" />
    </ol>
  )
}
