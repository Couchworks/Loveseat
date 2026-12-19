import type { InboxItem, InboxKind } from '@sofa-lite/shared'

export const kindNames: Record<InboxKind, string> = {
  question: 'Questions',
  gate: 'Gates to approve',
  validate: 'To validate',
  failed: 'Failed Phases',
}

const order: InboxKind[] = ['question', 'gate', 'validate', 'failed']

export const groupsOf = (items: InboxItem[]) =>
  order
    .map((kind) => ({ kind, label: kindNames[kind], items: items.filter((item) => item.kind === kind) }))
    .filter((group) => group.items.length > 0)

export const inOrder = (items: InboxItem[]) => groupsOf(items).flatMap((group) => group.items)
