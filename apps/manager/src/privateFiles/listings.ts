import { filesTarget } from '@loveseat/shared'
import { readFileSync } from 'node:fs'
import type { Config } from '../config.ts'
import type { Db } from '../db/index.ts'
import type { ProjectRow } from '../db/schema.ts'
import type { DockerClient } from '../executor/docker.ts'
import { findProject } from '../projects/store.ts'
import { failListing, filesOfProject, forgetListings, startListing, storeListing, type ListedFile } from './store.ts'
import { missingVolumeMessage } from './volume.ts'

// Passed to `node -e`, so the listing needs nothing in the image that a Run's image doesn't have.
export const listFilesScript = readFileSync(new URL('./listFiles.mjs', import.meta.url), 'utf8')

// Hashing some gigabytes takes minutes; a listing still going after this is stuck.
const listTimeout = 30 * 60_000

type Listing = { files: ListedFile[]; unreadable: string[] }

/** Reads the script's lines; throws unless they end with its `done` line, which a cut-off listing lacks. */
export function readListing(lines: string[]): Listing {
  const parsed = lines.map((line) => JSON.parse(line))
  const done = parsed.at(-1)
  if (done?.done !== true) throw new Error('the listing stopped before its end')
  return { files: parsed.slice(0, -1), unreadable: done.unreadable }
}

const sentence = (text: string) => (/[.!?]$/.test(text) ? text : `${text}.`)

const unreadableProblem = (unreadable: string[]) =>
  `${unreadable.length} of the files aren't readable by Runs, such as \`${unreadable[0]}\`: fill the volume again with the command shown, whose \`chmod\` lets Runs read them.`

/**
 * Lists the files in a Project's private files volume with their Git blob hashes, in a short-lived container that
 * mounts it read-only, and keeps the list. Hashing them all takes long, so it runs when asked, not on every Run.
 */
export function createFileListings({ db, docker, config }: { db: Db; docker: DockerClient; config: Config }) {
  const underWay = new Map<number, Promise<void>>()
  forgetListings(db)

  async function list(project: ProjectRow, volume: string): Promise<Listing> {
    // Docker would list a new, empty volume in place of a missing one.
    if (!(await docker.inspectVolume(volume))) throw new Error(missingVolumeMessage(project.key, volume))
    const container = await docker.start({
      name: `loveseat-files-list-${project.id}-${Date.now()}`,
      image: config.workerImages.claude,
      env: {},
      labels: { 'loveseat.files-list': project.key },
      volumes: [{ name: volume, target: filesTarget, readOnly: true }],
      network: 'none',
      extraHosts: [],
      command: ['node', '--input-type=module', '-e', listFilesScript, filesTarget],
    })
    const timer = setTimeout(() => void container.kill(), listTimeout)
    try {
      const lines: string[] = []
      const errors: string[] = []
      for await (const { stream, line } of container.output()) (stream === 'stdout' ? lines : errors).push(line)
      const exitCode = await container.wait()
      if (exitCode !== 0)
        throw new Error(`the listing exited with ${exitCode}${errors.length ? `: ${errors.at(-1)}` : ''}`)
      return readListing(lines)
    } finally {
      clearTimeout(timer)
      await container.remove()
    }
  }

  /** Lists the volume again, or joins the listing under way. Never throws: a failure is kept as the list's problem. */
  function refresh(project: ProjectRow): Promise<void> {
    const running = underWay.get(project.id)
    if (running) return running
    const volume = project.filesVolume
    if (volume === null) return Promise.resolve()
    startListing(db, project.id)
    const listing = list(project, volume)
      .then(
        ({ files, unreadable }) =>
          storeListing(db, project.id, volume, files, unreadable.length > 0 ? unreadableProblem(unreadable) : null),
        (error) => {
          console.error(`Could not list the private files of Project ${project.key}:`, error)
          failListing(db, project.id, volume, `The last listing failed: ${sentence((error as Error).message)}`)
        },
      )
      .finally(() => underWay.delete(project.id))
    underWay.set(project.id, listing)
    return listing
  }

  /** The files as last listed, listing them first when they never were; throws when they can't be listed. */
  async function ensure(project: ProjectRow) {
    await underWay.get(project.id)
    let current = findProject(db, project.id)
    if (current && current.filesListedAt === null) {
      await refresh(current)
      current = findProject(db, project.id)
    }
    if (!current) throw new Error(`Project ${project.key} is gone.`)
    if (current.filesListedAt === null) throw new Error(current.filesListProblem ?? 'They were never listed.')
    return filesOfProject(db, project.id)
  }

  return { refresh, ensure }
}

export type FileListings = ReturnType<typeof createFileListings>
