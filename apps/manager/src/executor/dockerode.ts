import { createInterface } from 'node:readline'
import { PassThrough } from 'node:stream'
import Docker from 'dockerode'
import type { DockerClient, OutputLine } from './docker.ts'
import { buildWithDockerode } from './dockerodeBuild.ts'
import { lineQueue } from './lineQueue.ts'

const ignoreMissing = (error: { statusCode?: number }) => {
  if (error.statusCode !== 404 && error.statusCode !== 409 && error.statusCode !== 304) throw error
}

function linesOf(docker: Docker, stream: NodeJS.ReadableStream) {
  const queue = lineQueue<OutputLine>()
  const stdout = new PassThrough()
  const stderr = new PassThrough()
  docker.modem.demuxStream(stream, stdout, stderr)
  stream.on('end', () => {
    stdout.end()
    stderr.end()
  })
  let open = 2
  for (const [name, pipe] of [
    ['stdout', stdout],
    ['stderr', stderr],
  ] as const) {
    const reader = createInterface({ input: pipe, crlfDelay: Infinity })
    reader.on('line', (line) => queue.push({ stream: name, line }))
    reader.on('close', () => --open === 0 && queue.end())
  }
  return queue
}

export function dockerodeClient(docker = new Docker()): DockerClient {
  return {
    async start(spec) {
      const container = await docker.createContainer({
        name: spec.name,
        Image: spec.image,
        Env: Object.entries(spec.env).map(([key, value]) => `${key}=${value}`),
        Labels: spec.labels,
        ...(spec.command && { Cmd: spec.command }),
        Tty: false,
        HostConfig: {
          Binds: spec.volumes.map(({ name, target, readOnly }) => `${name}:${target}${readOnly ? ':ro' : ''}`),
          ExtraHosts: spec.extraHosts,
          ...(spec.network && { NetworkMode: spec.network }),
          ...(spec.memory && { Memory: spec.memory, MemorySwap: spec.memory }),
        },
      })
      // Attach before starting, so no early output is missed.
      const stream = await container.attach({ stream: true, stdout: true, stderr: true })
      await container.start()
      const output = linesOf(docker, stream)
      return {
        id: container.id,
        output: () => output,
        wait: async () => (await container.wait()).StatusCode as number,
        kill: () => container.kill().then(() => undefined, ignoreMissing),
        remove: () => container.remove({ force: true }).then(() => undefined, ignoreMissing),
      }
    },
    remove: (containerId) =>
      docker
        .getContainer(containerId)
        .remove({ force: true })
        .then(() => undefined, ignoreMissing),
    removeVolume: (name) =>
      docker
        .getVolume(name)
        .remove()
        .then(
          () => undefined,
          (error: { statusCode?: number }) => {
            if (error.statusCode !== 404) throw error
          },
        ),
    async createVolume(name, labels) {
      await docker.createVolume({ Name: name, Labels: labels })
    },
    async inspectVolume(name) {
      try {
        const { Labels } = await docker.getVolume(name).inspect()
        return { labels: Labels ?? {} }
      } catch (error) {
        if ((error as { statusCode?: number }).statusCode === 404) return null
        throw error
      }
    },
    async inspectImage(name) {
      try {
        const { Id, Config } = await docker.getImage(name).inspect()
        return { id: Id, labels: Config.Labels ?? {}, user: Config.User ?? '' }
      } catch (error) {
        if ((error as { statusCode?: number }).statusCode === 404) return null
        throw error
      }
    },
    buildImage: (build) => buildWithDockerode(docker, build),
  }
}
