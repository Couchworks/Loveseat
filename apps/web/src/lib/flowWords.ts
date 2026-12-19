import type { PhaseRunStatus, WorkItemStatus } from '@sofa-lite/shared'

type Variant = 'default' | 'secondary' | 'destructive' | 'outline'

export const statusLooks: Record<WorkItemStatus, { label: string; variant: Variant }> = {
  running: { label: 'Running', variant: 'default' },
  waiting_question: { label: 'Waiting on an answer', variant: 'destructive' },
  waiting_gate: { label: 'Waiting for approval', variant: 'destructive' },
  waiting_validation: { label: 'Waiting for validation', variant: 'destructive' },
  failed: { label: 'Failed', variant: 'destructive' },
  done: { label: 'Done', variant: 'secondary' },
  closed: { label: 'Closed', variant: 'outline' },
}

export const phaseRunLooks: Record<PhaseRunStatus, { label: string; variant: Variant }> = {
  running: { label: 'Running', variant: 'default' },
  waiting_question: { label: 'Waiting on an answer', variant: 'destructive' },
  waiting_gate: { label: 'Waiting for approval', variant: 'destructive' },
  waiting_validation: { label: 'Waiting for validation', variant: 'destructive' },
  failed: { label: 'Failed', variant: 'destructive' },
  done: { label: 'Done', variant: 'secondary' },
  skipped: { label: 'Skipped', variant: 'outline' },
  sent_back: { label: 'Sent back', variant: 'outline' },
  stopped: { label: 'Stopped', variant: 'outline' },
}

export const patternNames = { solo: 'Solo', panel: 'Panel + Synthesis', review: 'Review and triage', human: 'A User' }
