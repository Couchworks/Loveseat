import type { IssueLink } from '../github/client.ts'
import type { IntakeContext } from '../intake/context.ts'
import type { Refresh } from '../intake/report.ts'

/** `checkBlockers` runs the checks of one Work Item one at a time. */
export type FlowContext = IntakeContext & {
  refresh: Refresh
  checkBlockers: (workItemId: number, cleared?: IssueLink) => Promise<void>
}

/** A flow action a User or agent asked for that can't happen now; the message says why. */
export class FlowRefused extends Error {}
