import { defaultFlow, type PhaseKey, type WorkItem } from '@loveseat/shared'

export type BoardColumnKey = PhaseKey | 'done' | 'closed'

export type BoardColumn = { key: BoardColumnKey; label: string; items: WorkItem[] }

const columns: { key: BoardColumnKey; label: string }[] = [
  ...defaultFlow.map(({ key, name }) => ({ key, label: name })),
  { key: 'done', label: 'Done' },
  { key: 'closed', label: 'Closed' },
]

export const columnOf = (item: WorkItem): BoardColumnKey =>
  item.status === 'done' || item.status === 'closed' ? item.status : item.phase

export function boardColumns(workItems: WorkItem[]): BoardColumn[] {
  const byKey = new Map<BoardColumnKey, WorkItem[]>(columns.map(({ key }) => [key, []]))
  for (const item of workItems) byKey.get(columnOf(item))!.push(item)
  return columns.map(({ key, label }) => ({
    key,
    label,
    items: byKey.get(key)!.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
  }))
}
