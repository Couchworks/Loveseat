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

export function fakeDocker(
  script: (spec: ContainerSpec) => Script = () => ({ lines: fixtureLines }),
  { build = () => ({}) }: { build?: (build: ImageBuild) => BuildScript } = {},
) {
  const started: ContainerSpec[] = []
  const removedVolumes: string[] = []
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
        remove: async () => {},
      }
    },
    remove: async () => {},
    removeVolume: async (name) => {
      removedVolumes.push(name)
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
  return { client, started, removedVolumes, images, builds }
}
