import type { Project } from '@loveseat/shared'
import { Link } from '@tanstack/react-router'
import { Badge } from '@/components/ui/Badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/Table'
import { momentOf } from '@/lib/format'
import { DeleteProjectDialog } from '@/projects/DeleteProjectDialog'

export function ProjectsTable({
  projects,
  runnerNameOf,
}: {
  projects: Project[]
  /** Names the Runner a Project runs on by default; null is the site default. */
  runnerNameOf: (id: number | null) => string
}) {
  return (
    <div className="overflow-hidden rounded-lg border">
      <Table aria-label="Projects">
        <TableHeader>
          <TableRow>
            <TableHead className="w-24">Key</TableHead>
            <TableHead>Name</TableHead>
            <TableHead>Repository</TableHead>
            <TableHead>Label</TableHead>
            <TableHead className="hidden md:table-cell">Default Runner</TableHead>
            <TableHead className="hidden md:table-cell">Added</TableHead>
            <TableHead>
              <span className="sr-only">Actions</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {projects.map((project) => (
            <TableRow key={project.id}>
              <TableCell className="font-mono text-xs">
                <Link
                  to="/projects/$projectKey"
                  params={{ projectKey: project.key }}
                  className="font-medium underline-offset-4 hover:underline"
                >
                  {project.key}
                </Link>
              </TableCell>
              <TableCell>{project.name}</TableCell>
              <TableCell>
                <a
                  href={`https://github.com/${project.repo}`}
                  className="font-mono text-xs underline-offset-4 hover:underline"
                >
                  {project.repo}
                </a>
              </TableCell>
              <TableCell>
                <Badge variant="outline">{project.label}</Badge>
              </TableCell>
              <TableCell className="hidden md:table-cell">{runnerNameOf(project.defaultRunnerId)}</TableCell>
              <TableCell className="hidden whitespace-nowrap md:table-cell">{momentOf(project.createdAt)}</TableCell>
              <TableCell className="text-right">
                <DeleteProjectDialog compact project={project} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}
