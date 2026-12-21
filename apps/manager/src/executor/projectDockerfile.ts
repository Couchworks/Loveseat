import { createHash } from 'node:crypto'
import type { Vendor } from '@loveseat/shared'

export const projectDockerfilePath = '.loveseat/Dockerfile'
export const buildTimeoutMs = 20 * 60_000
export const projectImageLabel = 'loveseat.project-image'

export const projectImageTag = (projectKey: string, vendor: Vendor) =>
  `loveseat-project-${projectKey.toLowerCase()}-${vendor}`

/** Ends as the worker user, so a file that forgets to switch back from root doesn't run the Agent as root. */
export const dockerfileToBuild = (text: string) => `${text.trimEnd()}\nUSER worker\n`

/** Whether the final stage starts from the worker image Loveseat passes in, rather than one Docker would pull. */
export function buildsOnWorker(text: string) {
  const bases = [...text.matchAll(/^[ \t]*FROM[ \t]+(\S+)/gim)].map((match) => match[1])
  return /^\$\{?LOVESEAT_WORKER\}?$/.test(bases.at(-1) ?? '')
}

export const projectImageLabels = (projectKey: string, built: string, workerImageId: string) => ({
  [projectImageLabel]: `${createHash('sha256').update(built).digest('hex')}@${workerImageId}`,
  'loveseat.project': projectKey,
})

export function durationText(milliseconds: number) {
  const seconds = Math.round(milliseconds / 1000)
  return seconds < 60 ? `${seconds} s` : `${Math.floor(seconds / 60)} min ${seconds % 60} s`
}

export function oneLine(text: string, max = 300) {
  const line = text.replace(/\s+/g, ' ').trim()
  return line.length > max ? `${line.slice(0, max - 1)}…` : line
}
