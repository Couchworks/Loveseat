import { phaseOf, type WorkItem } from '@loveseat/shared'
import { Link } from '@tanstack/react-router'
import { momentOf } from '@/lib/format'
import { WorkItemStatusBadge } from '../WorkItemStatusBadge'
import { columnOf } from './boardColumns'

export function BoardCard({ item }: { item: WorkItem }) {
  const column = columnOf(item)
  return (
    <Link
      to="/work-items/$workItemKey"
      params={{ workItemKey: item.key }}
      className="bg-background hover:bg-muted focus-visible:border-ring focus-visible:ring-ring/50 flex flex-col gap-1.5 rounded-md border p-2.5 outline-none focus-visible:ring-3"
    >
      <span className="text-muted-foreground font-mono text-xs">{item.key}</span>
      <span className="line-clamp-2 text-sm font-medium">{item.title}</span>
      <span className="text-muted-foreground flex flex-wrap items-center justify-between gap-1 text-xs">
        {column === 'closed' ? (
          <span>Closed in {phaseOf(item.phase).name}</span>
        ) : (
          column !== 'done' && <WorkItemStatusBadge status={item.status} />
        )}
        <span className="ml-auto">{momentOf(item.updatedAt)}</span>
      </span>
    </Link>
  )
}
