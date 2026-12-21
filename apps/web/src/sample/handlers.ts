import { decisionHandlers } from './handlers/decisions'
import { inboxHandlers } from './handlers/inbox'
import { projectHandlers } from './handlers/projects'
import { questionHandlers } from './handlers/questions'
import { runHandlers } from './handlers/runs'
import { runnerHandlers } from './handlers/runners'
import { sessionHandlers } from './handlers/session'
import { workItemHandlers } from './handlers/workItems'
import type { SampleHandlers } from './types'

export const handlers: SampleHandlers = {
  ...sessionHandlers,
  ...runnerHandlers,
  ...runHandlers,
  ...projectHandlers,
  ...workItemHandlers,
  ...decisionHandlers,
  ...inboxHandlers,
  ...questionHandlers,
}
