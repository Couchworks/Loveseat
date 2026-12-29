import { BoardCard } from './BoardCard'
import type { BoardColumn as Column } from './boardColumns'

export function BoardColumn({ column }: { column: Column }) {
  const headingId = `board-${column.key}`
  return (
    <section aria-labelledby={headingId} className="bg-muted/40 flex w-60 shrink-0 flex-col gap-2 rounded-lg p-2">
      <h2 id={headingId} className="px-1 text-sm font-medium">
        {column.label}{' '}
        <span className="text-muted-foreground">
          <span aria-hidden>· </span>
          {column.items.length}
          <span className="sr-only"> Work Items</span>
        </span>
      </h2>
      {column.items.length === 0 ? (
        <p className="text-muted-foreground px-1 text-sm">No Work Items</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {column.items.map((item) => (
            <li key={item.id}>
              <BoardCard item={item} />
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
