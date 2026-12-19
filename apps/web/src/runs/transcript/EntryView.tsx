import { Markdown } from '@/components/Markdown'
import { CodeOutput } from './CodeOutput'
import { Collapsible } from './Collapsible'
import { InitEntry } from './InitEntry'
import type { TranscriptItem } from './pairResults'
import { ResultEntry } from './ResultEntry'
import { ShellCallEntry } from './ShellCallEntry'
import { ThinkingEntry } from './ThinkingEntry'
import { ToolCallEntry } from './ToolCallEntry'

export function EntryView({ item: { event, result } }: { item: TranscriptItem }) {
  const { entry } = event
  switch (entry.kind) {
    case 'init':
      return <InitEntry init={entry} />
    case 'system':
      return <p className="text-muted-foreground font-mono text-xs whitespace-pre-wrap">{entry.text}</p>
    case 'text':
      return <Markdown>{entry.text}</Markdown>
    case 'thinking':
      return <ThinkingEntry text={entry.text} />
    case 'tool_call':
      return entry.name === 'Shell' ? (
        <ShellCallEntry call={entry} result={result} />
      ) : (
        <ToolCallEntry call={entry} result={result} />
      )
    case 'tool_result':
      return (
        <Collapsible summary={<span className="text-muted-foreground">Tool result</span>}>
          <CodeOutput error={entry.isError}>{entry.content}</CodeOutput>
        </Collapsible>
      )
    case 'result':
      return <ResultEntry result={entry} />
  }
}
