import { phaseOf, type WorkItem } from '@loveseat/shared'
import { Link } from '@tanstack/react-router'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/Table'
import { momentOf } from '@/lib/format'
import { WorkItemStatusBadge } from './WorkItemStatusBadge'

export function WorkItemsTable({
  workItems,
  showProject = true,
  label = 'Work Items',
}: {
  workItems: WorkItem[]
  showProject?: boolean
  label?: string
}) {
  return (
    <div className="overflow-hidden rounded-lg border">
      <Table aria-label={label}>
        <TableHeader>
          <TableRow>
            <TableHead className="w-24">Key</TableHead>
            <TableHead>Title</TableHead>
            {showProject && <TableHead className="hidden sm:table-cell">Project</TableHead>}
            <TableHead>Phase</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="hidden md:table-cell">Updated</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {workItems.map((item) => (
            <TableRow key={item.id}>
              <TableCell className="font-mono text-xs">
                <Link
                  to="/work-items/$workItemKey"
                  params={{ workItemKey: item.key }}
                  className="font-medium underline-offset-4 hover:underline"
                >
                  {item.key}
                </Link>
              </TableCell>
              <TableCell className="max-w-96">
                <Link
                  to="/work-items/$workItemKey"
                  params={{ workItemKey: item.key }}
                  className="block truncate underline-offset-4 hover:underline"
                >
                  {item.title}
                </Link>
              </TableCell>
              {showProject && (
                <TableCell className="hidden sm:table-cell">
                  <Link
                    to="/projects/$projectKey"
                    params={{ projectKey: item.projectKey }}
                    className="underline-offset-4 hover:underline"
                  >
                    {item.projectKey}
                  </Link>
                </TableCell>
              )}
              <TableCell>{phaseOf(item.phase).name}</TableCell>
              <TableCell>
                <WorkItemStatusBadge status={item.status} />
              </TableCell>
              <TableCell className="hidden whitespace-nowrap md:table-cell">{momentOf(item.updatedAt)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}
