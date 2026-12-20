import {
  phaseKeys,
  phaseOf,
  workItemStatuses,
  type PhaseKey,
  type WorkItem,
  type WorkItemStatus,
} from '@loveseat/shared'
import { statusLooks } from '@/lib/flowWords'

export const groupKeys = ['project', 'phase', 'status'] as const
export type GroupKey = (typeof groupKeys)[number]

export type WorkItemView = {
  group?: GroupKey
  project?: string
  phase?: PhaseKey
  status?: WorkItemStatus
  q?: string
}

type Dimension = {
  label: string
  allLabel: string
  of: (item: WorkItem) => string
  values: (items: WorkItem[]) => string[]
  nameOf: (value: string) => string
}

export const dimensions: Record<GroupKey, Dimension> = {
  project: {
    label: 'Project',
    allLabel: 'All projects',
    of: (item) => item.projectKey,
    values: (items) => [...new Set(items.map((item) => item.projectKey))].sort(),
    nameOf: (value) => value,
  },
  phase: {
    label: 'Phase',
    allLabel: 'All phases',
    of: (item) => item.phase,
    values: () => [...phaseKeys],
    nameOf: (value) => phaseOf(value as PhaseKey).name,
  },
  status: {
    label: 'Status',
    allLabel: 'All statuses',
    of: (item) => item.status,
    values: () => [...workItemStatuses],
    nameOf: (value) => statusLooks[value as WorkItemStatus].label,
  },
}

const memberOf = <T extends string>(list: readonly T[], value: unknown): T | undefined =>
  list.includes(value as T) ? (value as T) : undefined

// TanStack Router JSON-parses search values, so `?q=123` arrives as a number.
const textOf = (value: unknown) =>
  (typeof value === 'string' || typeof value === 'number') && String(value).trim() ? String(value) : undefined

// Keys stay as undefined when dropped: TanStack Router spreads the validated search over the raw one, so a
// missing key would let `?phase=nope` through. The URL leaves undefined values out.
export function parseView(search: Record<string, unknown>): WorkItemView {
  return {
    group: memberOf(groupKeys, search.group),
    project: textOf(search.project),
    phase: memberOf(phaseKeys, search.phase),
    status: memberOf(workItemStatuses, search.status),
    q: textOf(search.q),
  }
}

export const isFiltered = (view: WorkItemView) => Boolean(view.project || view.phase || view.status || view.q)

export function filterWorkItems(items: WorkItem[], view: WorkItemView) {
  const needle = view.q?.trim().toLowerCase()
  return items.filter(
    (item) =>
      groupKeys.every((key) => !view[key] || dimensions[key].of(item) === view[key]) &&
      (!needle || item.key.toLowerCase().includes(needle) || item.title.toLowerCase().includes(needle)),
  )
}

export function groupWorkItems(items: WorkItem[], group: GroupKey) {
  const dimension = dimensions[group]
  return dimension
    .values(items)
    .map((value) => ({
      value,
      label: dimension.nameOf(value),
      items: items.filter((item) => dimension.of(item) === value),
    }))
    .filter((g) => g.items.length > 0)
}

export function filterOptions(key: GroupKey, items: WorkItem[], view: WorkItemView) {
  const dimension = dimensions[key]
  const values = dimension.values(items)
  const chosen = view[key]
  // A Select shows a blank trigger for a value it has no option for, e.g. a linked ?project= that is gone.
  if (chosen && !values.includes(chosen)) values.push(chosen)
  return [
    { value: 'all', label: dimension.allLabel },
    ...values.map((value) => ({ value, label: dimension.nameOf(value) })),
  ]
}

export const clearFilters = (view: WorkItemView): WorkItemView => (view.group ? { group: view.group } : {})

export function countLabel(shown: number, total: number, filtered: boolean) {
  if (filtered) return `${shown} of ${total}`
  return `${total} Work Item${total === 1 ? '' : 's'}`
}
