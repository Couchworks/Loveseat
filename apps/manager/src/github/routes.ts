import type { GitHubResponse } from '@sofa-lite/shared'
import { Hono } from 'hono'
import type { AuthEnv } from '../auth/requireUser.ts'
import type { Db } from '../db/index.ts'
import type { GitHubClient } from './client.ts'
import { listInstallations, replaceInstallations } from './installations.ts'

export function githubRoutes(db: Db, github: GitHubClient | null) {
  const routes = new Hono<AuthEnv>()

  // Webhooks keep the list current; reading it from GitHub here also catches installs made before Sofa Lite ran.
  routes.get('/', async (c) => {
    if (github) {
      try {
        replaceInstallations(db, await github.listInstallations())
      } catch (error) {
        console.error('GitHub: could not list installations:', error)
      }
    }
    return c.json<GitHubResponse>({ configured: github !== null, installations: listInstallations(db) })
  })

  return routes
}
