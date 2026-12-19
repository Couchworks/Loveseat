import { phaseOf, type InboxItem } from '@sofa-lite/shared'
import { Link } from '@tanstack/react-router'
import { momentOf } from '@/lib/format'

export function InboxRow({ item, open }: { item: InboxItem; open: boolean }) {
  const detail = item.question?.text.split('\n')[0] ?? item.workItem.waitReason ?? ''
  return (
    <Link
      to="/inbox"
      search={{ item: item.id }}
      aria-current={open ? 'true' : undefined}
      className={`flex flex-col gap-0.5 border-b px-4 py-3 text-sm ${open ? 'bg-muted/40 border-l-primary border-l-2' : 'hover:bg-muted/50'}`}
    >
      <span className="flex items-center gap-2 text-xs">
        <span className="font-mono">{item.workItem.key}</span>
        <span className="text-muted-foreground">{phaseOf(item.workItem.phase).name}</span>
        <span className="text-muted-foreground ml-auto">{momentOf(item.since)}</span>
      </span>
      <span className="line-clamp-2 font-medium">{item.workItem.title}</span>
      <span className="text-muted-foreground line-clamp-1 text-xs">{detail}</span>
    </Link>
  )
}
