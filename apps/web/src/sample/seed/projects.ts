import { filesCommandsOf, type Project } from '@loveseat/shared'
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
    privateFiles: true,
    files: {
      volume: 'loveseat-files-3f9c2a1b',
      ...filesCommandsOf('loveseat-files-3f9c2a1b'),
      list: { count: 1204, totalBytes: 7_730_941_133, listedAt: ago(60 * 24) },
      listing: false,
      listProblem: null,
    },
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
    privateFiles: false,
    files: null,
    createdAt: ago(60 * 24 * 25),
  },
  {
    id: 3,
    key: 'LANTERN',
    name: 'Lantern (game)',
    repo: 'northwind/lantern',
    label: 'loveseat',
    installationId: 502,
    // Follows the site default, Claude Max, so the Preview shows a Project on Site default.
    defaultRunnerId: null,
    phaseRunners: {},
    // A desktop game: the repository's own command makes screenshots and videos, which stay private.
    previews: 'captures',
    privateAttachments: true,
    privateFiles: false,
    files: null,
    createdAt: ago(60 * 24 * 10),
  },
]
