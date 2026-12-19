import type { TranscriptEntry } from '@sofa-lite/shared'
import { CircleAlert, SquareTerminal } from 'lucide-react'
import { CodeOutput } from './CodeOutput'
import { Collapsible } from './Collapsible'

type ToolCall = Extract<TranscriptEntry, { kind: 'tool_call' }>
type ToolResult = Extract<TranscriptEntry, { kind: 'tool_result' }>

// Codex wraps each command as `/bin/bash -lc '…'`; the part inside is what the agent ran.
const commandOf = (input: unknown) => {
  const command = String((input as { command?: unknown } | null)?.command ?? '')
  return command.match(/^\/bin\/(?:ba)?sh -lc '(.*)'$/s)?.[1] ?? command
}

/** A command Codex ran, with its output. */
export function ShellCallEntry({ call, result }: { call: ToolCall; result: ToolResult | null }) {
  const command = commandOf(call.input)
  return (
    <Collapsible
      summary={
        <>
          <SquareTerminal aria-hidden className="text-muted-foreground size-3.5 shrink-0" />
          <span className="min-w-0 truncate font-mono">$ {command}</span>
          {result?.isError && <CircleAlert aria-label="failed" className="text-destructive size-3.5 shrink-0" />}
          {!result && <span className="text-muted-foreground shrink-0">· running…</span>}
        </>
      }
    >
      <CodeOutput>{`$ ${command}`}</CodeOutput>
      {result && <CodeOutput error={result.isError}>{result.content}</CodeOutput>}
    </Collapsible>
  )
}
