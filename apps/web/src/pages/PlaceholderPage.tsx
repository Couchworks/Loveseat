import { EmptyState } from '@/components/EmptyState'
import { Page } from '@/shell/Page'

export function PlaceholderPage({ title, empty, children }: { title: string; empty: string; children: string }) {
  return (
    <Page title={title}>
      <EmptyState title={empty}>{children}</EmptyState>
    </Page>
  )
}
