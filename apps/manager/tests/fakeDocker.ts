import { readFileSync } from 'node:fs'
import { buildOutput } from '../src/executor/buildOutput.ts'
import type { ContainerSpec, DockerClient, ImageBuild, ImageFacts } from '../src/executor/docker.ts'

const linesOf = (name: string) =>
  readFileSync(new URL(`../../../worker/stub/${name}`, import.meta.url), 'utf8')
    .split('\n')
    .filter(Boolean)

export const fixtureLines = linesOf('transcript.jsonl')
export const codexFixtureLines = linesOf('codex-transcript.jsonl')

/** `hold` keeps the container running after its lines, as a real agent does while it calls tools. */
type Script = { lines: string[]; exitCode?: number; hold?: Promise<void> }

/** `hold` keeps the build running; `user` overrides the built image's last USER line. */
export type BuildScript = { output?: string[]; error?: string; user?: string; hold?: Promise<void> }

const lastUserOf = (dockerfile: string) => [...dockerfile.matchAll(/^USER\s+(\S+)/gm)].at(-1)?.[1] ?? 'root'

/** `failVolumeCreate` and `failVolumeRemove` are Docker's error for creating or removing any volume. */
type Options = { build?: (build: ImageBuild) => BuildScript; failVolumeCreate?: string; failVolumeRemove?: string }

export function fakeDocker(
  script: (spec: ContainerSpec) => Script = () => ({ lines: fixtureLines }),
  { build = () => ({}), failVolumeCreate, failVolumeRemove }: Options = {},
) {
  const started: ContainerSpec[] = []
  /** The names of the containers removed. */
  const removed: string[] = []
  const removedVolumes: string[] = []
  /** Volumes made with `createVolume`, with their labels; unlike Docker, starting a container makes none. */
  const volumes = new Map<string, Record<string, string>>()
  /** Images by tag or ID. Any other name, but a project image's, is a worker image with the ID `sha256:<name>`. */
  const images = new Map<string, ImageFacts>()
  const builds: ImageBuild[] = []
  const client: DockerClient = {
    async start(spec) {
      started.push(spec)
      const { lines, exitCode = 0, hold = Promise.resolve() } = script(spec)
      let killed = false
      let onKill = () => {}
      const kill = new Promise<void>((resolve) => (onKill = resolve))
      return {
        id: `fake-${spec.name}`,
        async *output() {
          for (const line of lines) yield { stream: 'stdout' as const, line }
          await Promise.race([hold, kill])
        },
        wait: async () => (killed ? 137 : exitCode),
        kill: async () => {
          killed = true
          onKill()
        },
        remove: async () => {
          removed.push(spec.name)
        },
      }
    },
    remove: async () => {},
    removeVolume: async (name) => {
      if (failVolumeRemove) throw new Error(failVolumeRemove)
      volumes.delete(name)
      removedVolumes.push(name)
    },
    createVolume: async (name, labels) => {
      if (failVolumeCreate) throw new Error(failVolumeCreate)
      volumes.set(name, volumes.get(name) ?? labels)
    },
    inspectVolume: async (name) => {
      const labels = volumes.get(name)
      return labels ? { labels } : null
    },
    inspectImage: async (name) =>
      images.get(name) ??
      (name.startsWith('loveseat-project-') ? null : { id: `sha256:${name}`, labels: {}, user: 'worker' }),
    async buildImage(request) {
      builds.push(request)
      const { output: lines = [], error, user, hold = Promise.resolve() } = build(request)
      const output = buildOutput()
      for (const line of lines) output.add(line)
      const aborted = new Promise<void>((_, reject) =>
        request.signal.addEventListener('abort', () => reject(output.failure('The build was aborted.'))),
      )
      await Promise.race([hold, aborted])
      if (error) throw output.failure(error)
      const id = `sha256:build-${builds.length}`
      const image = { id, labels: request.labels, user: user ?? lastUserOf(request.dockerfile) }
      images.set(request.tag, image)
      images.set(id, image)
      return { id }
    },
  }
  return { client, started, removed, removedVolumes, volumes, images, builds }
}
