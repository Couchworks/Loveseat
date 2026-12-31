import type { Kit } from '../kit'
import type { Project } from '@loveseat/shared'

/** Labelled while GitHub marks it blocked by two open issues, so Triage hasn't started. */
export const acme10 = (kit: Kit, project: Project) =>
  kit.item({
    project,
    number: 10,
    title: 'Add gift wrapping at checkout',
    body: 'Let shoppers add gift wrapping and a note to an order at checkout, priced per item.',
    phase: 'triage',
    status: 'waiting_blocker',
    waitReason:
      'Blocked by #104 and acme/billing#18, still open. Triage starts once they close or their links are removed.',
    track: null,
    createdAgo: 60 * 4,
    updatedAgo: 60 * 4,
    phases: [],
  })
