import type { Db } from '../db/index.ts'
import type { ProjectRow } from '../db/schema.ts'
import type { DockerClient } from '../executor/docker.ts'
import { findProject, updateProject, useFilesVolume } from '../projects/store.ts'
import { filesLabel, newFilesVolumeName } from './volume.ts'

/** The volume to use when private files are turned on: the remembered one while Docker has it, or else a new one. */
export async function volumeFor(docker: DockerClient, remembered: string | null, projectKey: string) {
  if (remembered && (await docker.inspectVolume(remembered))) return { volume: remembered, created: false }
  // Creating a volume that exists already would quietly share it, perhaps with another Loveseat on this host.
  let volume = newFilesVolumeName()
  while (await docker.inspectVolume(volume)) volume = newFilesVolumeName()
  await docker.createVolume(volume, { [filesLabel]: projectKey })
  return { volume, created: true }
}

export const removeFilesVolume = (docker: DockerClient, volume: string) =>
  docker.removeVolume(volume).catch((error) => console.error(`Could not remove the volume ${volume}:`, error))

/**
 * Turns the Project's private files on; throws Docker's error when no volume could be made. Null when the Project
 * was deleted meanwhile. A volume another request stored meanwhile wins over the one made here.
 */
export async function switchOn(db: Db, docker: DockerClient, project: ProjectRow): Promise<ProjectRow | null> {
  const { volume, created } = await volumeFor(docker, project.filesVolume, project.key)
  const current = findProject(db, project.id)
  const raced = current !== null && current.filesVolume !== project.filesVolume
  if (created && (current === null || raced)) await removeFilesVolume(docker, volume)
  if (current === null) return null
  if (raced || current.filesVolume === volume) return updateProject(db, current.id, { privateFiles: true })!
  return useFilesVolume(db, current.id, volume)!
}
