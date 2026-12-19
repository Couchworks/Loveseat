import { readFileSync } from 'node:fs'
import type { ContainerSpec, DockerClient } from '../src/executor/docker.ts'

export const fixtureLines = readFileSync(new URL('../../../worker/stub/transcript.jsonl', import.meta.url), 'utf8')
  .split('\n')
  .filter(Boolean)

/** `hold` keeps the container running after its lines, as a real agent does while it calls tools. */
type Script = { lines: string[]; exitCode?: number; hold?: Promise<void> }

export function fakeDocker(script: (spec: ContainerSpec) => Script = () => ({ lines: fixtureLines })) {
  const started: ContainerSpec[] = []
  const removedVolumes: string[] = []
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
  }
  return { client, started, removedVolumes }
}
