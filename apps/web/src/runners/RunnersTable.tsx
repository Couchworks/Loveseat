import type { Runner } from '@loveseat/shared'
import { Command } from '@/components/Command'
import { VendorBadge } from '@/components/VendorBadge'
import { Badge } from '@/components/ui/Badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/Table'
import { momentOf } from '@/lib/format'
import { DeleteRunnerButton } from './DeleteRunnerButton'
import { SignInState } from './SignInState'

const authLabels: Record<Runner['authKind'], string> = { api_key: 'API key', subscription: 'Subscription' }

export function RunnersTable({ runners, siteDefaultId }: { runners: Runner[]; siteDefaultId: number | null }) {
  return (
    <div className="overflow-hidden rounded-lg border">
      <Table aria-label="Runners">
        <TableHeader>
          <TableRow>
            <TableHead>Name</TableHead>
            <TableHead>Runs</TableHead>
            <TableHead>Auth</TableHead>
            <TableHead>Sign-in</TableHead>
            <TableHead>Concurrency</TableHead>
            <TableHead className="hidden 2xl:table-cell">Added</TableHead>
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
                  <span className="flex flex-wrap items-center gap-1.5">
                    {runner.name}
                    {runner.id === siteDefaultId && <Badge variant="secondary">Site default</Badge>}
                  </span>
                  {runner.signInCommand && (
                    <div className="flex max-w-md flex-col gap-1">
                      <span className="text-muted-foreground text-xs font-normal">
                        Sign it in once on the Docker host:
                      </span>
                      <Command command={runner.signInCommand} copyLabel="Copy the sign-in command" />
                      {runner.vendor === 'codex' && (
                        <span className="text-muted-foreground text-xs font-normal whitespace-normal">
                          It signs in with a device code: turn device codes on in ChatGPT&apos;s security settings
                          first.
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </TableCell>
              <TableCell className="align-top">
                <VendorBadge vendor={runner.vendor} />
              </TableCell>
              <TableCell className="align-top">
                <Badge variant="outline">{authLabels[runner.authKind]}</Badge>
              </TableCell>
              <TableCell className="align-top">
                <SignInState runner={runner} />
              </TableCell>
              <TableCell className="align-top tabular-nums">{runner.concurrency}</TableCell>
              <TableCell className="hidden align-top 2xl:table-cell">{momentOf(runner.createdAt)}</TableCell>
              <TableCell className="text-right align-top">
                <DeleteRunnerButton runner={runner} isSiteDefault={runner.id === siteDefaultId} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}
