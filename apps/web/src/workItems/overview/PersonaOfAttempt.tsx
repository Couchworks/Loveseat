import type { PhaseRun } from '@loveseat/shared'
import { Badge } from '@/components/ui/Badge'

export function PersonaOfAttempt({ phaseRun: { persona, personaNote } }: { phaseRun: PhaseRun }) {
  if (!persona && !personaNote) return null
  return (
    <div className="flex flex-col gap-1 text-sm">
      {persona && (
        <p className="flex items-center gap-1.5">
          <span className="text-muted-foreground">Persona</span>
          <Badge variant="outline">{persona}</Badge>
        </p>
      )}
      {personaNote && <p className="text-muted-foreground text-xs whitespace-pre-line">{personaNote}</p>}
    </div>
  )
}
