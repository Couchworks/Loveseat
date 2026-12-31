import type { ProjectResponse } from '@loveseat/shared'
import { Hono } from 'hono'
import type { AuthEnv } from '../auth/requireUser.ts'
import type { Db } from '../db/index.ts'
import { findProject, findProjectByKey, toProject } from '../projects/store.ts'
import type { FileListings } from './listings.ts'

/** Mounted at `/projects/:key/files`. */
export function fileRoutes(db: Db, listings: FileListings) {
  const routes = new Hono<AuthEnv>()

  // Hashing every file can outlast a proxy's timeout, so this answers at once; the Project says while it lists.
  routes.post('/refresh', (c) => {
    const project = findProjectByKey(db, c.req.param('key') ?? '')
    if (!project) return c.json({ error: 'not found' }, 404)
    if (!project.privateFiles) return c.json({ error: `Project ${project.key} has no private files.` }, 400)
    void listings.refresh(project)
    return c.json<ProjectResponse>({ project: toProject(findProject(db, project.id)!) }, 202)
  })

  return routes
}
