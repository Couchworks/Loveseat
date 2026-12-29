import { skillLabelPrefix, type Skill } from '@loveseat/shared'
import { TableCell, TableRow } from '@/components/ui/Table'
import { SkillFileLink } from './SkillFileLink'

export function SkillRow({ skill: { slug, name, description, path }, repo }: { skill: Skill; repo: string }) {
  return (
    <TableRow className="align-top">
      <TableCell className="whitespace-normal">
        <span className="block font-medium">{name}</span>
        <span className="text-muted-foreground block text-xs">{description}</span>
        <span className="block md:hidden">
          <SkillFileLink repo={repo} path={path} />
        </span>
      </TableCell>
      <TableCell className="font-mono text-xs break-all whitespace-normal">
        {skillLabelPrefix}
        {slug}
      </TableCell>
      <TableCell className="hidden whitespace-normal md:table-cell">
        <SkillFileLink repo={repo} path={path} />
      </TableCell>
    </TableRow>
  )
}
