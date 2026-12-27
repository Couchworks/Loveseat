import { personaLabelPrefix, phaseOf, type PersonasResponse } from '@loveseat/shared'
import { Badge } from '@/components/ui/Badge'
import { TableCell, TableRow } from '@/components/ui/Table'
import { PersonaFileLink } from './PersonaFileLink'

export function PersonaRow({ persona, repo }: { persona: PersonasResponse['personas'][number]; repo: string }) {
  const { slug, name, phases, level, instructions, builtIn } = persona
  const phaseNames = phases.map((phase) => phaseOf(phase).name).join(', ')
  const from = builtIn ? 'Built-in' : <PersonaFileLink repo={repo} file={`${slug}.md`} />
  return (
    <TableRow className="align-top">
      <TableCell className="whitespace-normal">
        <span className="flex flex-wrap items-center gap-1.5">
          <span title={instructions} className="font-medium">
            {name}
          </span>
          {level && <Badge variant="outline">{level}</Badge>}
        </span>
        <span className="text-muted-foreground block text-xs sm:hidden">{phaseNames}</span>
        <span className="text-muted-foreground block text-xs md:hidden">{from}</span>
      </TableCell>
      <TableCell className="font-mono text-xs break-all whitespace-normal">
        {personaLabelPrefix}
        {slug}
      </TableCell>
      <TableCell className="hidden whitespace-normal sm:table-cell">{phaseNames}</TableCell>
      <TableCell className="hidden md:table-cell">{from}</TableCell>
    </TableRow>
  )
}
