import type { GitHubResponse } from '@loveseat/shared'
import { Hono } from 'hono'
import type { AuthEnv } from '../auth/requireUser.ts'
import type { Db } from '../db/index.ts'
import type { GitHubClient } from './client.ts'
import { listInstallations, replaceInstallations } from './installations.ts'

export function githubRoutes(db: Db, github: GitHubClient | null) {
  const routes = new Hono<AuthEnv>()
  const stored = (): GitHubResponse => ({ configured: github !== null, installations: listInstallations(db) })

  routes.get('/', (c) => c.json(stored()))

  // Webhooks keep the list current; reading it from GitHub also catches installs made before Loveseat ran.
  // It walks every installation and repo, so only the New Project form asks for it.
  routes.post('/refresh', async (c) => {
    if (github) {
      try {
        replaceInstallations(db, await github.listInstallations())
      } catch (error) {
        console.error('GitHub: could not list installations:', error)
      }
    }
    return c.json(stored())
  })

  return routes
}
