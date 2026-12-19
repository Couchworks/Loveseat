import type { TranscriptEntry } from '@sofa-lite/shared'
import { CircleAlert, Wrench } from 'lucide-react'
import { CodeOutput } from './CodeOutput'
import { Collapsible } from './Collapsible'
import { summaryOf } from './summaryOf'

type ToolCall = Extract<TranscriptEntry, { kind: 'tool_call' }>
type ToolResult = Extract<TranscriptEntry, { kind: 'tool_result' }>

export function ToolCallEntry({ call, result }: { call: ToolCall; result: ToolResult | null }) {
  const summary = summaryOf(call.input)
  return (
    <Collapsible
      summary={
        <>
          <Wrench aria-hidden className="text-muted-foreground size-3.5 shrink-0" />
          <span className="font-mono font-medium">{call.name}</span>
          {summary && <span className="text-muted-foreground min-w-0 truncate font-mono">{summary}</span>}
          {result?.isError && <CircleAlert aria-label="failed" className="text-destructive size-3.5 shrink-0" />}
          {!result && <span className="text-muted-foreground shrink-0">· running…</span>}
        </>
      }
    >
      <CodeOutput>{JSON.stringify(call.input, null, 2)}</CodeOutput>
      {result && <CodeOutput error={result.isError}>{result.content}</CodeOutput>}
    </Collapsible>
  )
}
