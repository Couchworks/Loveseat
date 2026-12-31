import type { Project } from '@loveseat/shared'
import { ago } from '../time'
import { runnerIds } from './runners'

export const sampleProjects = (): Project[] => [
  {
    id: 1,
    key: 'ACME',
    name: 'Storefront',
    repo: 'acme/storefront',
    label: 'loveseat',
    installationId: 501,
    defaultRunnerId: runnerIds.claudeSubscription,
    // A signed-out subscription Runner a Project uses shows in the Inbox.
    phaseRunners: { review: runnerIds.codexSubscription },
    previews: 'build',
    privateFiles: false,
    files: null,
    createdAt: ago(60 * 24 * 30),
  },
  {
    id: 2,
    key: 'DOCS',
    name: 'Docs site',
    repo: 'acme/docs',
    label: 'loveseat',
    installationId: 501,
    defaultRunnerId: runnerIds.claudeKey,
    phaseRunners: { triage: runnerIds.codexKey },
    previews: 'ci',
    privateFiles: false,
    files: null,
    createdAt: ago(60 * 24 * 25),
  },
]
