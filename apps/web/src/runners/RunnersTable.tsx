import type { Runner } from '@sofa-lite/shared'
import { Badge } from '@/components/ui/Badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/Table'
import { momentOf } from '@/lib/format'
import { DeleteRunnerButton } from './DeleteRunnerButton'
import { SignInCommand } from './SignInCommand'

const authLabels: Record<Runner['authKind'], string> = { api_key: 'API key', subscription: 'Subscription' }

export function RunnersTable({ runners }: { runners: Runner[] }) {
  return (
    <div className="overflow-hidden rounded-lg border">
      <Table aria-label="Runners">
        <TableHeader>
          <TableRow>
            <TableHead>Name</TableHead>
            <TableHead>Auth</TableHead>
            <TableHead>Concurrency</TableHead>
            <TableHead className="hidden md:table-cell">Added</TableHead>
            <TableHead>
              <span className="sr-only">Actions</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {runners.map((runner) => (
            <TableRow key={runner.id}>
              <TableCell className="align-top font-medium">
                <div className="flex flex-col gap-1.5">
                  <span>
                    {runner.name} <span className="text-muted-foreground font-normal">· Claude Code</span>
                  </span>
                  {runner.signInCommand && (
                    <div className="flex max-w-xl flex-col gap-1">
                      <span className="text-muted-foreground text-xs font-normal">
                        Sign it in once on the Docker host:
                      </span>
                      <SignInCommand command={runner.signInCommand} />
                    </div>
                  )}
                </div>
              </TableCell>
              <TableCell className="align-top">
                <Badge variant="outline">{authLabels[runner.authKind]}</Badge>
              </TableCell>
              <TableCell className="align-top tabular-nums">{runner.concurrency}</TableCell>
              <TableCell className="hidden align-top md:table-cell">{momentOf(runner.createdAt)}</TableCell>
              <TableCell className="text-right align-top">
                <DeleteRunnerButton runner={runner} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}
