import {
  createProjectRequestSchema,
  type ProjectResponse,
  type ProjectsResponse,
  type WorkItemsResponse,
} from '@sofa-lite/shared'
import { Hono } from 'hono'
import type { AuthEnv } from '../auth/requireUser.ts'
import type { Db } from '../db/index.ts'
import { installationOfRepo } from '../github/installations.ts'
import { findRunner } from '../runners/store.ts'
import { jsonBody } from '../validation.ts'
import { listWorkItems, toWorkItem } from '../workItems/store.ts'
import { createProject, findProjectByKey, listProjects, toProject } from './store.ts'

export function projectRoutes(db: Db) {
  const routes = new Hono<AuthEnv>()
  const notFound = { error: 'not found' } as const

  routes.get('/', (c) => c.json<ProjectsResponse>({ projects: listProjects(db).map(toProject) }))

  routes.post('/', jsonBody(createProjectRequestSchema), (c) => {
    const request = c.req.valid('json')
    const installation = installationOfRepo(db, request.repo)
    if (!installation) return c.json({ error: `The GitHub App is not installed on ${request.repo}.` }, 400)
    if (findProjectByKey(db, request.key))
      return c.json({ error: `A Project already has the key ${request.key}.` }, 409)
    if (request.defaultRunnerId !== null && !findRunner(db, request.defaultRunnerId)) {
      return c.json({ error: 'No such Runner.' }, 400)
    }
    const repo = installation.repos.find((known) => known.toLowerCase() === request.repo.toLowerCase())!
    const project = createProject(db, { ...request, repo, installationId: installation.id })
    return c.json<ProjectResponse>({ project: toProject(project) }, 201)
  })

  routes.get('/:key', (c) => {
    const project = findProjectByKey(db, c.req.param('key'))
    return project ? c.json<ProjectResponse>({ project: toProject(project) }) : c.json(notFound, 404)
  })

  routes.get('/:key/work-items', (c) => {
    const project = findProjectByKey(db, c.req.param('key'))
    if (!project) return c.json(notFound, 404)
    return c.json<WorkItemsResponse>({ workItems: listWorkItems(db, project.id).map(toWorkItem) })
  })

  return routes
}
