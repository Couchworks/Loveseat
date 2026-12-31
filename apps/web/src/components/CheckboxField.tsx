import type { ReactNode } from 'react'

export function CheckboxField({
  id,
  label,
  checked,
  onCheckedChange,
  hint,
}: {
  id: string
  label: ReactNode
  checked: boolean
  onCheckedChange: (checked: boolean) => void
  hint?: ReactNode
}) {
  const hintId = hint ? `${id}-hint` : undefined
  return (
    <div className="flex items-start gap-2">
      <input
        id={id}
        type="checkbox"
        checked={checked}
        onChange={(event) => onCheckedChange(event.target.checked)}
        aria-describedby={hintId}
        className="accent-primary mt-0.5 size-4 shrink-0"
      />
      <div className="grid gap-1">
        <label htmlFor={id} className="text-sm leading-none font-medium select-none">
          {label}
        </label>
        {hint && (
          <div id={hintId} className="text-muted-foreground grid gap-1 text-xs">
            {hint}
          </div>
        )}
      </div>
    </div>
  )
}
