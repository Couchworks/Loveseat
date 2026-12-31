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
    privateAttachments: false,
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
    privateAttachments: false,
    createdAt: ago(60 * 24 * 25),
  },
  {
    id: 3,
    key: 'LANTERN',
    name: 'Lantern (game)',
    repo: 'northwind/lantern',
    label: 'loveseat',
    installationId: 502,
    defaultRunnerId: runnerIds.claudeSubscription,
    phaseRunners: {},
    // A desktop game: the repository's own command makes screenshots and videos, which stay private.
    previews: 'captures',
    privateAttachments: true,
    createdAt: ago(60 * 24 * 10),
  },
]
