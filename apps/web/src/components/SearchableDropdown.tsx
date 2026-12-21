import { cn } from 'cn'
import { useMemo } from 'react'
import { matchesSearch } from '@/components/matchesSearch'
import { Badge } from '@/components/ui/Badge'
import {
  Combobox,
  ComboboxCollection,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxGroup,
  ComboboxGroupLabel,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
  ComboboxTrigger,
  ComboboxValue,
} from '@/components/ui/Combobox'

export type Option = { value: string; label: string; note?: string }
export type OptionGroup = { label: string; options: Option[] }

type SearchableDropdownProps = {
  id?: string
  groups: OptionGroup[]
  value: string
  onValueChange: (value: string) => void
  searchLabel: string
  emptyText: string
  className?: string
  disabled?: boolean
  'aria-invalid'?: boolean
  'aria-describedby'?: string
}

export function SearchableDropdown({
  groups,
  value,
  onValueChange,
  searchLabel,
  emptyText,
  className,
  disabled,
  ...trigger
}: SearchableDropdownProps) {
  const options = useMemo(
    () => new Map(groups.flatMap((group) => group.options.map((option) => [option.value, option] as const))),
    [groups],
  )
  const items = useMemo(
    () => groups.map((group) => ({ label: group.label, items: group.options.map((option) => option.value) })),
    [groups],
  )
  const labelOf = (one: string) => options.get(one)?.label ?? one
  const showGroupLabels = groups.length > 1

  return (
    <Combobox
      items={items}
      value={value}
      onValueChange={(chosen: string | null) => chosen !== null && onValueChange(chosen)}
      itemToStringLabel={labelOf}
      // The default filter ignores punctuation, so `acme/d` would match `acmed`.
      filter={(one: string, query: string) => matchesSearch(labelOf(one), query)}
      autoHighlight
      disabled={disabled}
    >
      <ComboboxTrigger className={cn('w-full min-w-0', className)} {...trigger}>
        <ComboboxValue />
      </ComboboxTrigger>
      <ComboboxContent>
        {/* In the popup, not the field: clearing an input in the field clears the chosen value. */}
        <ComboboxInput aria-label={searchLabel} placeholder={`${searchLabel}…`} />
        <ComboboxEmpty>{emptyText}</ComboboxEmpty>
        <ComboboxList>
          {(group: (typeof items)[number]) => (
            <ComboboxGroup key={group.label} items={group.items}>
              {showGroupLabels && <ComboboxGroupLabel>{group.label}</ComboboxGroupLabel>}
              <ComboboxCollection>
                {(one: string) => {
                  const option = options.get(one)
                  return (
                    <ComboboxItem key={one} value={one}>
                      <span className="min-w-0 truncate">{option?.label ?? one}</span>
                      {option?.note && (
                        <Badge variant="secondary" className="ml-auto">
                          {option.note}
                        </Badge>
                      )}
                    </ComboboxItem>
                  )
                }}
              </ComboboxCollection>
            </ComboboxGroup>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  )
}
