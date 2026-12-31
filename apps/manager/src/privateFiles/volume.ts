import { filesTarget } from '@loveseat/shared'
import { randomUUID } from 'node:crypto'
import type { ProjectRow } from '../db/schema.ts'
import type { DockerClient, VolumeMount } from '../executor/docker.ts'

export const filesLabel = 'loveseat.project'

// Random, so two Loveseat databases on one Docker host never share a volume.
export const newFilesVolumeName = () => `loveseat-files-${randomUUID().slice(0, 8)}`

export const missingVolumeMessage = (projectKey: string, volume: string | null) =>
  `Project \`${projectKey}\`'s private files volume \`${volume ?? 'none'}\` is missing on the Docker host. Turn Private files off and on again on the Project page to make a new one, fill it, then Retry.`

/**
 * The read-only mount of the Project's private files, or none when they are off. Docker would quietly mount a new,
 * empty volume in place of a missing one, so a missing volume fails the Run instead.
 */
export async function filesMountsOf(docker: DockerClient, project: ProjectRow): Promise<VolumeMount[]> {
  if (!project.privateFiles) return []
  const volume = project.filesVolume
  if (volume === null || !(await docker.inspectVolume(volume))) {
    throw new Error(missingVolumeMessage(project.key, volume))
  }
  return [{ name: volume, target: filesTarget, readOnly: true }]
}
