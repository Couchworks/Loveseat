import type { WorkItem } from '@sofa-lite/shared'
import { Link } from '@tanstack/react-router'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/Table'
import { momentOf } from '@/lib/format'
import { WorkItemStateBadge } from './WorkItemStateBadge'

export function WorkItemsTable({ workItems, showProject = true }: { workItems: WorkItem[]; showProject?: boolean }) {
  return (
    <div className="overflow-hidden rounded-lg border">
      <Table aria-label="Work Items">
        <TableHeader>
          <TableRow>
            <TableHead className="w-24">Key</TableHead>
            <TableHead>Title</TableHead>
            {showProject && <TableHead className="hidden sm:table-cell">Project</TableHead>}
            <TableHead>State</TableHead>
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
              <TableCell className="max-w-96 truncate">{item.title}</TableCell>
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
              <TableCell>
                <WorkItemStateBadge state={item.state} />
              </TableCell>
              <TableCell className="hidden whitespace-nowrap md:table-cell">{momentOf(item.updatedAt)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}
