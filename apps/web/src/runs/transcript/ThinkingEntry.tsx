import { Markdown } from '@/components/Markdown'
import { Collapsible } from './Collapsible'

// Codex's reasoning summaries open with a bold heading, such as `**Reading the repository**`.
const headingOf = (text: string) => text.match(/^\*\*(.+?)\*\*/)?.[1] ?? null

export function ThinkingEntry({ text }: { text: string }) {
  const heading = headingOf(text)
  return (
    <Collapsible
      summary={
        <span className="text-muted-foreground italic">
          Thinking{heading && <span className="not-italic"> · {heading}</span>}
        </span>
      }
    >
      <div className="text-muted-foreground text-sm italic">
        <Markdown>{text}</Markdown>
      </div>
    </Collapsible>
  )
}
