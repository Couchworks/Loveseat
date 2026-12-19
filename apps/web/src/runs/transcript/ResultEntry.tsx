import type { TranscriptEntry } from '@sofa-lite/shared'
import { CircleCheck, CircleX } from 'lucide-react'
import { costOf, countOf, durationOf } from '@/lib/format'

type Result = Extract<TranscriptEntry, { kind: 'result' }>

export function ResultEntry({ result }: { result: Result }) {
  const facts: [string, string][] = [
    ['Cost', result.costUsd !== null ? costOf(result.costUsd) : '—'],
    ['Duration', result.durationMs !== null ? durationOf(result.durationMs) : '—'],
    ['Turns', result.turns !== null ? countOf(result.turns) : '—'],
    ['Tokens in', countOf(result.inputTokens + result.cacheReadTokens + result.cacheWriteTokens)],
    ['Tokens out', countOf(result.outputTokens)],
  ]
  return (
    <div className="bg-card flex flex-col gap-2 rounded-lg border p-3">
      <p className="flex items-center gap-1.5 font-medium">
        {result.isError ? (
          <CircleX aria-hidden className="text-destructive size-4" />
        ) : (
          <CircleCheck aria-hidden className="size-4 text-emerald-600 dark:text-emerald-400" />
        )}
        {result.isError ? `Ended with an error (${result.subtype})` : 'Finished'}
      </p>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-1 text-sm sm:grid-cols-5">
        {facts.map(([term, value]) => (
          <div key={term}>
            <dt className="text-muted-foreground text-xs">{term}</dt>
            <dd className="tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      {result.isError && result.text && <p className="text-destructive text-sm whitespace-pre-wrap">{result.text}</p>}
    </div>
  )
}
