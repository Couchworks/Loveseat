import type { IntakeContext } from '../intake/context.ts'
import type { Refresh } from '../intake/report.ts'

export type FlowContext = IntakeContext & { refresh: Refresh }

/** A flow action a User or agent asked for that can't happen now; the message says why. */
export class FlowRefused extends Error {}
