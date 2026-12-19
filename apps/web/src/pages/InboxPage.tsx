import { useQuery } from '@tanstack/react-query'
import { EmptyState } from '@/components/EmptyState'
import { Loading } from '@/components/Loading'
import { Problem } from '@/components/Problem'
import { groupsOf } from '@/inbox/grouping'
import { InboxItemView } from '@/inbox/InboxItemView'
import { InboxRow } from '@/inbox/InboxRow'
import { RunnersToSignIn } from '@/inbox/RunnersToSignIn'
import { inboxQuery } from '@/lib/workItemQueries'
import { Page } from '@/shell/Page'

export function InboxPage({ itemId }: { itemId?: string }) {
  const inbox = useQuery(inboxQuery)
  const items = inbox.data?.items
  const open = items?.find((item) => item.id === itemId)
  return (
    <Page
      title="Inbox"
      actions={items && <span className="text-muted-foreground text-sm">{items.length} waiting</span>}
    >
      {inbox.isPending && <Loading />}
      <Problem error={inbox.error} />
      {inbox.data && inbox.data.runnersToSignIn.length > 0 && <RunnersToSignIn runners={inbox.data.runnersToSignIn} />}
      {items?.length === 0 && (
        <EmptyState title="Nothing waits for you.">
          Questions, Gates, validations and failed Phases land here.
        </EmptyState>
      )}
      {items && items.length > 0 && (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-[20rem_1fr]">
          <nav
            aria-label="Waiting for you"
            className={`h-fit overflow-hidden rounded-lg border ${itemId ? 'hidden md:block' : ''}`}
          >
            {groupsOf(items).map((group) => (
              <section key={group.kind} aria-label={group.label}>
                <h2 className="text-muted-foreground bg-muted/50 border-b px-4 py-1.5 text-xs font-medium">
                  {group.label} · {group.items.length}
                </h2>
                <ul>
                  {group.items.map((item) => (
                    <li key={item.id}>
                      <InboxRow item={item} open={item.id === itemId} />
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </nav>
          <div className={`min-w-0 ${itemId ? '' : 'hidden md:block'}`}>
            {open ? (
              <InboxItemView key={open.id} item={open} />
            ) : (
              <p className="text-muted-foreground grid h-40 place-items-center rounded-lg border border-dashed text-sm">
                {itemId ? 'That no longer waits for you.' : 'Choose an item to see it and act on it.'}
              </p>
            )}
          </div>
        </div>
      )}
    </Page>
  )
}
