import { Link } from '@tanstack/react-router'
import { TableCell, TableRow } from '@/components/ui/Table'
import type { RunGroup } from './groupRunsByWorkItem'

export function RunGroupRow({ group }: { group: RunGroup }) {
  const count = `${group.runs.length} ${group.runs.length === 1 ? 'Run' : 'Runs'}`
  return (
    <TableRow className="bg-muted/50 hover:bg-muted/50">
      <TableCell colSpan={7} className="text-xs">
        {group.workItemKey ? (
          <Link
            to="/work-items/$workItemKey"
            params={{ workItemKey: group.workItemKey }}
            className="font-mono font-medium underline-offset-4 hover:underline"
          >
            {group.workItemKey}
          </Link>
        ) : (
          <span className="font-medium">No Work Item</span>
        )}
        <span className="text-muted-foreground"> · {count}</span>
      </TableCell>
    </TableRow>
  )
}
