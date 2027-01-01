import { filesCommandsOf, isArchived, isKnownPublic, type Project, type ProjectFiles } from '@loveseat/shared'
import { samplePersonas } from '../seed/personas'
import { sampleSkills } from '../seed/skills'
import { found, refused, SampleProblem } from '../problem'
import { now } from '../time'
import type { SampleHandlers, SampleStore } from '../types'
import { byNewestUpdate } from './workItems'

export const projectOf = (store: SampleStore, key: string) =>
  found(store.projects.find((project) => project.key === key))

// The manager asks Docker for a new volume, or reuses the one it remembers.
const filesFor = (project: Pick<Project, 'files'>): ProjectFiles => {
  if (project.files) return project.files
  const volume = `loveseat-files-${Math.random().toString(16).slice(2, 10).padEnd(8, '0')}`
  return { volume, ...filesCommandsOf(volume), list: null, listing: false, listProblem: null }
}

// Listing takes minutes on the host; the sample takes a few seconds, so the page's polling shows.
const listingMs = 3000

const unknownRunnerIn = (store: SampleStore, ids: (number | null | undefined)[]) =>
  ids.some((id) => typeof id === 'number' && !store.runners.some((runner) => runner.id === id))

export const projectHandlers: Pick<
  SampleHandlers,
  | 'GET /api/projects'
  | 'POST /api/projects'
  | 'GET /api/projects/:key'
  | 'PATCH /api/projects/:key'
  | 'DELETE /api/projects/:key'
  | 'POST /api/projects/:key/files/refresh'
  | 'GET /api/projects/:key/work-items'
  | 'GET /api/projects/:key/personas'
  | 'GET /api/projects/:key/skills'
> = {
  'GET /api/projects': (store) => ({ projects: store.projects }),
  'POST /api/projects': (store, { body }) => {
    const installation = store.github.installations.find((one) => one.repos.includes(body.repo))
    if (!installation) throw new SampleProblem(400, `The GitHub App is not installed on ${body.repo}.`)
    if (isArchived(installation, body.repo)) throw new SampleProblem(400, `${body.repo} is archived on GitHub.`)
    if (store.projects.some((project) => project.key === body.key)) {
      throw new SampleProblem(409, `A Project already has the key ${body.key}.`)
    }
    const phaseRunners = body.phaseRunners ?? {}
    if (unknownRunnerIn(store, [body.defaultRunnerId, ...Object.values(phaseRunners)])) {
      throw new SampleProblem(400, 'No such Runner.')
    }
    const project: Project = {
      id: store.nextId++,
      key: body.key,
      name: body.name,
      repo: body.repo,
      label: body.label ?? 'loveseat',
      installationId: installation.id,
      defaultRunnerId: body.defaultRunnerId ?? null,
      phaseRunners,
      previews: body.previews ?? 'build',
      privateAttachments: body.privateAttachments ?? !isKnownPublic(installation, body.repo),
      privateFiles: body.privateFiles ?? false,
      files: body.privateFiles ? filesFor({ files: null }) : null,
      createdAt: now(),
    }
    store.projects.push(project)
    return { project }
  },
  'GET /api/projects/:key': (store, { params }) => ({ project: projectOf(store, params.key) }),
  'PATCH /api/projects/:key': (store, { params, body }) => {
    const project = projectOf(store, params.key)
    if (unknownRunnerIn(store, [body.defaultRunnerId, ...Object.values(body.phaseRunners ?? {})])) {
      throw new SampleProblem(400, 'No such Runner.')
    }
    const changes = Object.fromEntries(Object.entries(body).filter(([, value]) => value !== undefined))
    Object.assign(project, changes)
    if (body.privateFiles) project.files = filesFor(project)
    return { project }
  },
  // Unlike the manager, it deletes a Project with active Runs too: the sample's Runs never end on their own.
  'DELETE /api/projects/:key': (store, { params, query }) => {
    const project = projectOf(store, params.key)
    if (project.files?.listing) {
      throw refused(`Project ${project.key} is listing its private files. Wait for it to finish, then delete it.`)
    }
    if (project.files && query?.deleteFiles !== '1') {
      throw refused(`Project ${project.key} has private files in \`${project.files.volume}\`. Confirm deleting them.`)
    }
    store.projects = store.projects.filter((one) => one !== project)
    const removed = new Set(
      store.workItems
        .filter((sample) => sample.workItem.projectKey === project.key)
        .map((sample) => sample.workItem.key),
    )
    store.workItems = store.workItems.filter((sample) => !removed.has(sample.workItem.key))
    for (const run of store.runs) {
      if (run.workItemKey && removed.has(run.workItemKey)) Object.assign(run, { workItemKey: null, phaseRunId: null })
    }
    return { ok: true }
  },
  'POST /api/projects/:key/files/refresh': (store, { params }) => {
    const project = projectOf(store, params.key)
    const files = project.files
    if (!project.privateFiles || !files) throw new SampleProblem(400, `Project ${project.key} has no private files.`)
    files.listing = true
    setTimeout(() => {
      files.listing = false
      files.listProblem = null
      files.list = { count: files.list?.count ?? 0, totalBytes: files.list?.totalBytes ?? 0, listedAt: now() }
    }, listingMs)
    return { project }
  },
  'GET /api/projects/:key/work-items': (store, { params }) => {
    const project = projectOf(store, params.key)
    const workItems = store.workItems.filter((sample) => sample.workItem.projectKey === project.key)
    return { workItems: byNewestUpdate(workItems) }
  },
  'GET /api/projects/:key/personas': (store, { params }) => samplePersonas(projectOf(store, params.key).repo),
  'GET /api/projects/:key/skills': (store, { params }) => sampleSkills(projectOf(store, params.key).repo),
}
