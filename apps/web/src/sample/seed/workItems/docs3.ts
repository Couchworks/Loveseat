import type { Project } from '@loveseat/shared'
import type { Kit } from '../kit'

/** Just labelled: its Triage runs on Codex, and no Track is picked yet. */
export const docs3 = (kit: Kit, project: Project) =>
  kit.item({
    project,
    number: 3,
    title: 'Document the CLI flags',
    body: 'Every flag of `acme deploy` should have a line in the reference, with an example.',
    phase: 'triage',
    status: 'running',
    track: null,
    createdAgo: 3,
    updatedAgo: 3,
    phases: [{ phase: 'triage', status: 'running', ago: 3, runs: [{ role: 'Triager' }] }],
  })
