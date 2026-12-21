import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Readable } from 'node:stream'
import type Docker from 'dockerode'
import { buildOutput } from './buildOutput.ts'
import type { ImageBuild } from './docker.ts'

type Progress = {
  stream?: string
  status?: string
  error?: string
  errorDetail?: { message?: string }
  aux?: { ID?: string }
}

const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error))

/** Follows the build's stream to its end: Docker reports a failed step inside it, not as a failed request. */
function follow(docker: Docker, stream: NodeJS.ReadableStream, onProgress: (event: Progress) => void) {
  return new Promise<void>((resolve, reject) =>
    docker.modem.followProgress(stream, (error: Error | null) => (error ? reject(error) : resolve()), onProgress),
  )
}

export async function buildWithDockerode(docker: Docker, { dockerfile, tag, buildArgs, labels, signal }: ImageBuild) {
  const output = buildOutput()
  let error: string | null = null
  let id: string | null = null
  // The context holds only the Dockerfile, so a build can't COPY from anywhere on this host.
  const context = await mkdtemp(join(tmpdir(), 'loveseat-build-'))
  try {
    await writeFile(join(context, 'Dockerfile'), dockerfile)
    const stream = await docker.buildImage(
      { context, src: ['Dockerfile'] },
      // Version 1 is the classic builder: version 2 would make dockerode open a BuildKit session. No `pull`: the
      // worker image exists only on this host.
      { t: tag, buildargs: buildArgs, labels, rm: true, forcerm: true, version: '1', abortSignal: signal },
    )
    const destroy = () => (stream as Readable).destroy()
    signal.addEventListener('abort', destroy, { once: true })
    try {
      await follow(docker, stream, (event) => {
        output.add(event.stream ?? event.status ?? '')
        if (event.error || event.errorDetail) error = event.errorDetail?.message ?? event.error ?? 'Unknown error.'
        if (event.aux?.ID) id = event.aux.ID
      })
    } finally {
      signal.removeEventListener('abort', destroy)
    }
  } catch (failed) {
    error = messageOf(failed)
  } finally {
    await rm(context, { recursive: true, force: true })
  }
  // An abort can end the stream as if it had finished.
  if (signal.aborted) throw output.failure('The build was aborted.')
  if (error) throw output.failure(error)
  if (!id) throw output.failure('Docker reported no image ID.')
  return { id: id as string }
}
