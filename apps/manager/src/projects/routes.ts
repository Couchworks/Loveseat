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
import type { DockerClient } from '../executor/docker.ts'
import type { GitHubClient } from '../github/client.ts'
import { installationOfRepo } from '../github/installations.ts'
import { catalogueOf } from '../personas/catalogue.ts'
import { removeFilesVolume, switchOn, volumeFor } from '../privateFiles/switchOn.ts'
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

const volumeProblem = (error: unknown) =>
  `Couldn't create the private files volume: ${error instanceof Error ? error.message : String(error)}`

const unknownRunnerIn = (db: Db, runnerIds: (number | null | undefined)[]) =>
  runnerIds.some((id) => typeof id === 'number' && !findRunner(db, id))

export function projectRoutes(db: Db, github: GitHubClient | null, docker: DockerClient) {
  const routes = new Hono<AuthEnv>()
  const notFound = { error: 'not found' } as const

  routes.get('/', (c) => c.json<ProjectsResponse>({ projects: listProjects(db).map(toProject) }))

  routes.post('/', jsonBody(createProjectRequestSchema), async (c) => {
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
    let filesVolume: string | null = null
    if (request.privateFiles) {
      try {
        filesVolume = (await volumeFor(docker, null, request.key)).volume
      } catch (error) {
        return c.json({ error: volumeProblem(error) }, 502)
      }
    }
    let project
    try {
      project = createProject(db, {
        ...request,
        repo,
        installationId: installation.id,
        filesVolume,
        privateAttachments,
      })
    } catch (error) {
      if (filesVolume) await removeFilesVolume(docker, filesVolume)
      throw error
    }
    return c.json<ProjectResponse>({ project: toProject(project) }, 201)
  })

  routes.get('/:key', (c) => {
    const project = findProjectByKey(db, c.req.param('key'))
    return project ? c.json<ProjectResponse>({ project: toProject(project) }) : c.json(notFound, 404)
  })

  routes.patch('/:key', jsonBody(updateProjectRequestSchema), async (c) => {
    let project = findProjectByKey(db, c.req.param('key'))
    if (!project) return c.json(notFound, 404)
    const { privateFiles, ...request } = c.req.valid('json')
    if (unknownRunnerIn(db, [request.defaultRunnerId, ...Object.values(request.phaseRunners ?? {})])) {
      return c.json({ error: 'No such Runner.' }, 400)
    }
    if (privateFiles) {
      try {
        project = await switchOn(db, docker, project)
      } catch (error) {
        return c.json({ error: volumeProblem(error) }, 502)
      }
      if (!project) return c.json(notFound, 404)
    }
    // Turning private files off keeps the volume and its files, so turning them on again brings them back.
    const fields = { ...request, ...(privateFiles === false && { privateFiles }) }
    const updated = Object.keys(fields).length > 0 ? updateProject(db, project.id, fields)! : project
    return c.json<ProjectResponse>({ project: toProject(updated) })
  })

  routes.delete('/:key', async (c) => {
    const project = findProjectByKey(db, c.req.param('key'))
    if (!project) return c.json(notFound, 404)
    if (hasActiveRuns(db, project.id)) {
      return c.json({ error: `Project ${project.key} has queued or running Runs. Cancel them first.` }, 409)
    }
    // The listing container holds the volume, so Docker wouldn't remove it.
    if (project.filesListingSince) {
      return c.json(
        { error: `Project ${project.key} is listing its private files. Wait for it to finish, then delete it.` },
        409,
      )
    }
    const { filesVolume } = project
    // The volume may hold the only copy of the files on this host.
    if (filesVolume && c.req.query('deleteFiles') !== '1') {
      return c.json(
        { error: `Project ${project.key} has private files in \`${filesVolume}\`. Confirm deleting them.` },
        409,
      )
    }
    deleteProject(db, project.id)
    if (filesVolume) await removeFilesVolume(docker, filesVolume)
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
