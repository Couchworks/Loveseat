import type { InboxItem } from '@sofa-lite/shared'
import { Link } from '@tanstack/react-router'
import { CircleAlert, GitMerge, MessageCircleQuestion, ShieldCheck } from 'lucide-react'
import { EmptyState } from '@/components/EmptyState'
import { kindNames } from '@/inbox/grouping'
import { momentOf } from '@/lib/format'

const icons = { question: MessageCircleQuestion, gate: ShieldCheck, validate: GitMerge, failed: CircleAlert }

export function WaitingOnYou({ items }: { items: InboxItem[] }) {
  if (items.length === 0) return <EmptyState title="Nothing waits on you">The Inbox is empty.</EmptyState>
  return (
    <ul className="divide-y rounded-lg border">
      {items.map((item) => {
        const Icon = icons[item.kind]
        return (
          <li key={item.id}>
            <Link
              to="/inbox"
              search={{ item: item.id }}
              className="hover:bg-muted/50 flex items-start gap-3 p-3 text-sm"
            >
              <Icon className="text-destructive mt-0.5 size-4 shrink-0" />
              <span className="flex min-w-0 flex-col">
                <span className="truncate">
                  <span className="font-mono text-xs font-medium">{item.workItem.key}</span>{' '}
                  {item.question?.text.split('\n')[0] ?? item.workItem.title}
                </span>
                <span className="text-muted-foreground text-xs">
                  {kindNames[item.kind]} · {momentOf(item.since)}
                </span>
              </span>
            </Link>
          </li>
        )
      })}
    </ul>
  )
}
