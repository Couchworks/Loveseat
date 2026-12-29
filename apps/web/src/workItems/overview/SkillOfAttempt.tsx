import type { PhaseRun } from '@loveseat/shared'
import { Badge } from '@/components/ui/Badge'

export function SkillOfAttempt({ phaseRun: { skill } }: { phaseRun: PhaseRun }) {
  if (!skill) return null
  return (
    <p className="flex items-center gap-1.5 text-sm">
      <span className="text-muted-foreground">Skill</span>
      <Badge variant="outline">{skill}</Badge>
    </p>
  )
}
