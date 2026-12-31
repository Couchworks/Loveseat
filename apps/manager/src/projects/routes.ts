import {
  builtInPersonas,
  createProjectRequestSchema,
  isArchived,
  isKnownPublic,
  updateProjectRequestSchema,
  type OkResponse,
  type PersonasResponse,
  type ProjectResponse,
  type ProjectsResponse,
  type SkillsResponse,
  type WorkItemsResponse,
} from '@loveseat/shared'
import { Hono } from 'hono'
import type { AuthEnv } from '../auth/requireUser.ts'
import type { Db } from '../db/index.ts'
import type { GitHubClient } from '../github/client.ts'
import { installationOfRepo } from '../github/installations.ts'
import { catalogueOf } from '../personas/catalogue.ts'
import { findRunner } from '../runners/store.ts'
import { skillCatalogue } from '../skills/catalogue.ts'
import { jsonBody } from '../validation.ts'
import { listWorkItems, toWorkItem } from '../workItems/store.ts'
import {
  createProject,
  deleteProject,
  findProjectByKey,
  hasActiveRuns,
  listProjects,
  toProject,
  updateProject,
} from './store.ts'

const unknownRunnerIn = (db: Db, runnerIds: (number | null | undefined)[]) =>
  runnerIds.some((id) => typeof id === 'number' && !findRunner(db, id))

export function projectRoutes(db: Db, github: GitHubClient | null) {
  const routes = new Hono<AuthEnv>()
  const notFound = { error: 'not found' } as const

  routes.get('/', (c) => c.json<ProjectsResponse>({ projects: listProjects(db).map(toProject) }))

  routes.post('/', jsonBody(createProjectRequestSchema), (c) => {
    const request = c.req.valid('json')
    const installation = installationOfRepo(db, request.repo)
    if (!installation) return c.json({ error: `The GitHub App is not installed on ${request.repo}.` }, 400)
    if (isArchived(installation, request.repo)) {
      return c.json({ error: `${request.repo} is archived on GitHub.` }, 400)
    }
    if (findProjectByKey(db, request.key))
      return c.json({ error: `A Project already has the key ${request.key}.` }, 409)
    if (unknownRunnerIn(db, [request.defaultRunnerId, ...Object.values(request.phaseRunners)])) {
      return c.json({ error: 'No such Runner.' }, 400)
    }
    const repo = installation.repos.find((known) => known.toLowerCase() === request.repo.toLowerCase())!
    // A repo not known to be public may be private, and a private one's pictures must not be public by default.
    const privateAttachments = request.privateAttachments ?? !isKnownPublic(installation, repo)
    const project = createProject(db, { ...request, repo, installationId: installation.id, privateAttachments })
    return c.json<ProjectResponse>({ project: toProject(project) }, 201)
  })

  routes.get('/:key', (c) => {
    const project = findProjectByKey(db, c.req.param('key'))
    return project ? c.json<ProjectResponse>({ project: toProject(project) }) : c.json(notFound, 404)
  })

  routes.patch('/:key', jsonBody(updateProjectRequestSchema), (c) => {
    const project = findProjectByKey(db, c.req.param('key'))
    if (!project) return c.json(notFound, 404)
    const request = c.req.valid('json')
    if (unknownRunnerIn(db, [request.defaultRunnerId, ...Object.values(request.phaseRunners ?? {})])) {
      return c.json({ error: 'No such Runner.' }, 400)
    }
    const updated = Object.keys(request).length > 0 ? updateProject(db, project.id, request)! : project
    return c.json<ProjectResponse>({ project: toProject(updated) })
  })

  routes.delete('/:key', (c) => {
    const project = findProjectByKey(db, c.req.param('key'))
    if (!project) return c.json(notFound, 404)
    if (hasActiveRuns(db, project.id)) {
      return c.json({ error: `Project ${project.key} has queued or running Runs. Cancel them first.` }, 409)
    }
    deleteProject(db, project.id)
    return c.json<OkResponse>({ ok: true })
  })

  routes.get('/:key/work-items', (c) => {
    const project = findProjectByKey(db, c.req.param('key'))
    if (!project) return c.json(notFound, 404)
    return c.json<WorkItemsResponse>({ workItems: listWorkItems(db, project.id).map(toWorkItem) })
  })

  routes.get('/:key/personas', async (c) => {
    const project = findProjectByKey(db, c.req.param('key'))
    if (!project) return c.json(notFound, 404)
    const { personas, invalid, repositoryRead } = await catalogueOf(github, project)
    return c.json<PersonasResponse>({
      personas: personas.map((persona) => ({ ...persona, builtIn: builtInPersonas.includes(persona) })),
      invalid,
      repositoryRead,
    })
  })

  routes.get('/:key/skills', async (c) => {
    const project = findProjectByKey(db, c.req.param('key'))
    if (!project) return c.json(notFound, 404)
    return c.json<SkillsResponse>(await skillCatalogue(github, project))
  })

  return routes
}
