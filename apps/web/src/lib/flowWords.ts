import type { CheckResult, PartStatus, PhaseRunStatus, ProjectPreviews, WorkItemStatus } from '@loveseat/shared'

type Variant = 'default' | 'secondary' | 'destructive' | 'outline'

export const statusLooks: Record<WorkItemStatus, { label: string; variant: Variant }> = {
  waiting_blocker: { label: 'Blocked by an issue', variant: 'outline' },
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

export const patternNames = {
  solo: 'Solo',
  panel: 'Panel + Synthesis',
  review: 'Review and triage',
  parts: 'Parts, then an Integrator',
  human: 'A User',
}

export const checkResultLooks: Record<CheckResult, { label: string; className: string }> = {
  pass: { label: 'Pass', className: 'text-emerald-700 dark:text-emerald-400' },
  fail: { label: 'Fail', className: 'text-destructive' },
  not_checked: { label: 'Not checked', className: 'text-muted-foreground' },
}

export const projectPreviewsNames: Record<ProjectPreviews, string> = {
  build: "Built by the Showcaser, unless the Project's CI deployed one",
  ci: "Deployed by the Project's CI",
  captures: "Captures: the Showcaser makes screenshots and videos with the repository's own command",
  none: 'None: Showcase is skipped',
}

export const partLooks: Record<PartStatus, { label: string; variant: Variant }> = {
  waiting: { label: 'Waiting', variant: 'outline' },
  not_started: { label: 'Not started', variant: 'outline' },
  queued: { label: 'Queued', variant: 'outline' },
  running: { label: 'Running', variant: 'default' },
  done: { label: 'Done', variant: 'secondary' },
  blocked: { label: 'Blocked', variant: 'destructive' },
  failed: { label: 'Failed', variant: 'destructive' },
  stopped: { label: 'Stopped', variant: 'outline' },
  asked: { label: 'Waiting for an answer', variant: 'outline' },
}

export const privateAttachmentsHint =
  "Screenshots, videos and other files this Project's Runs upload open only for Users signed in to Loveseat, and the GitHub Report links here instead of showing them."
