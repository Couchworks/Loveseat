import type { WorkItem } from '@loveseat/shared'
import type { Ref } from 'react'
import { Dropdown } from '@/components/Dropdown'
import { Button } from '@/components/ui/Button'
import { Label } from '@/components/ui/Label'
import { WorkItemsSearch } from './WorkItemsSearch'
import { dimensions, filterOptions, groupKeys, isFiltered, type GroupKey, type WorkItemView } from './workItemView'

const groupOptions = [
  { value: 'none', label: 'None' },
  ...groupKeys.map((key) => ({ value: key, label: dimensions[key].label })),
]

const chosen = (value: string, fallback: string) => (value === fallback || value === '' ? undefined : value)

export function WorkItemsToolbar({
  view,
  items,
  onViewChange,
  onClear,
  searchRef,
}: {
  view: WorkItemView
  items: WorkItem[]
  onViewChange: (view: WorkItemView) => void
  onClear: () => void
  searchRef: Ref<HTMLInputElement>
}) {
  return (
    <div role="search" aria-label="Filter Work Items" className="flex flex-wrap items-end gap-3">
      <div className="basis-full sm:min-w-48 sm:flex-1 sm:basis-auto">
        <WorkItemsSearch q={view.q} onSearch={(q) => onViewChange({ ...view, q })} ref={searchRef} />
      </div>
      {groupKeys.map((key) => (
        <div key={key} className="grid w-[calc(50%-0.375rem)] gap-1.5 sm:w-40">
          <Label htmlFor={`work-items-${key}`}>{dimensions[key].label}</Label>
          <Dropdown
            id={`work-items-${key}`}
            options={filterOptions(key, items, view)}
            value={view[key] ?? 'all'}
            onValueChange={(value) => onViewChange({ ...view, [key]: chosen(value, 'all') })}
          />
        </div>
      ))}
      <div className="grid w-[calc(50%-0.375rem)] gap-1.5 sm:w-40">
        <Label htmlFor="work-items-group">Group by</Label>
        <Dropdown
          id="work-items-group"
          options={groupOptions}
          value={view.group ?? 'none'}
          onValueChange={(value) => onViewChange({ ...view, group: chosen(value, 'none') as GroupKey | undefined })}
        />
      </div>
      {isFiltered(view) && (
        <Button variant="ghost" size="sm" onClick={onClear}>
          Clear filters
        </Button>
      )}
    </div>
  )
}
