import type { WorkItem } from '@loveseat/shared'
import { WorkItemsTable } from './WorkItemsTable'
import { groupWorkItems, type GroupKey } from './workItemView'

export function GroupedWorkItems({ items, group }: { items: WorkItem[]; group?: GroupKey }) {
  if (!group) return <WorkItemsTable workItems={items} />
  return (
    <div className="flex flex-col gap-6">
      {groupWorkItems(items, group).map((g) => (
        <section key={g.value} aria-label={g.label} className="flex flex-col gap-2">
          <h2 className="text-muted-foreground text-xs font-medium">
            {g.label} · {g.items.length}
          </h2>
          <WorkItemsTable workItems={g.items} label={g.label} showProject={group !== 'project'} />
        </section>
      ))}
    </div>
  )
}
