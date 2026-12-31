import type { ReactNode } from 'react'
import { Label } from '@/components/ui/Label'

type CheckboxFieldProps = {
  id: string
  label: string
  checked: boolean
  onCheckedChange: (checked: boolean) => void
  hint?: ReactNode
}

export function CheckboxField({ id, label, checked, onCheckedChange, hint }: CheckboxFieldProps) {
  const hintId = hint ? `${id}-hint` : undefined
  return (
    <div className="grid gap-1.5">
      <div className="flex items-center gap-2">
        <input
          id={id}
          type="checkbox"
          checked={checked}
          onChange={(event) => onCheckedChange(event.target.checked)}
          aria-describedby={hintId}
          className="accent-primary focus-visible:ring-ring/50 size-4 rounded outline-none focus-visible:ring-3"
        />
        <Label htmlFor={id}>{label}</Label>
      </div>
      {hint && (
        <div id={hintId} className="text-muted-foreground grid gap-1 text-xs">
          {hint}
        </div>
      )}
    </div>
  )
}
