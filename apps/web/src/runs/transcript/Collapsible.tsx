import { ChevronRight } from 'lucide-react'
import type { ReactNode } from 'react'

export function Collapsible({ summary, children }: { summary: ReactNode; children: ReactNode }) {
  return (
    <details className="group">
      <summary className="flex cursor-pointer list-none items-center gap-1.5 text-xs [&::-webkit-details-marker]:hidden">
        <ChevronRight
          aria-hidden
          className="text-muted-foreground size-3.5 shrink-0 transition-transform group-open:rotate-90"
        />
        {summary}
      </summary>
      <div className="mt-1.5 flex flex-col gap-1.5 pl-5">{children}</div>
    </details>
  )
}
