import { useQuery } from '@tanstack/react-query'
import { EmptyState } from '@/components/EmptyState'
import { Loading } from '@/components/Loading'
import { Problem } from '@/components/Problem'
import { Table, TableBody, TableHead, TableHeader, TableRow } from '@/components/ui/Table'
import { projectSkillsQuery } from '@/lib/projectQueries'
import { InvalidSkillFiles } from './InvalidSkillFiles'
import { SkillRow } from './SkillRow'

export function SkillsView({ projectKey, repo }: { projectKey: string; repo: string }) {
  const { data, isPending, error } = useQuery(projectSkillsQuery(projectKey))
  const read = data?.repositoryRead ? data : null
  return (
    <section aria-labelledby="skills" className="flex flex-col gap-3">
      <div>
        <h2 id="skills" className="font-medium">
          Skills
        </h2>
        <p className="text-muted-foreground text-sm">
          An issue labelled with a skill’s label runs that skill instead of a Spec and Plan: its description is the
          skill’s input. The repository keeps its skills in <code className="text-xs">.agents/skills</code> or{' '}
          <code className="text-xs">.claude/skills</code> on its main branch.
        </p>
      </div>
      {isPending && <Loading />}
      <Problem error={error} />
      {data && !data.repositoryRead && (
        <p role="alert" className="text-destructive text-sm">
          GitHub couldn’t be read, so the skills can’t be listed.
        </p>
      )}
      {read && <InvalidSkillFiles files={read.invalid} repo={repo} />}
      {read && read.skills.length === 0 && read.invalid.length === 0 && (
        <EmptyState title="No skills yet">
          Add a folder with a <code className="text-xs">SKILL.md</code> to{' '}
          <code className="text-xs">.agents/skills</code> on the main branch, then label an issue{' '}
          <code className="text-xs">skill:&lt;folder&gt;</code>.
        </EmptyState>
      )}
      {read && read.skills.length > 0 && (
        <div className="overflow-hidden rounded-lg border">
          <Table aria-label="Skills">
            <TableHeader>
              <TableRow>
                <TableHead>Skill</TableHead>
                <TableHead>Label</TableHead>
                <TableHead className="hidden md:table-cell">Path</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {read.skills.map((skill) => (
                <SkillRow key={skill.slug} skill={skill} repo={repo} />
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </section>
  )
}
