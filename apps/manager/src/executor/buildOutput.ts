import { ImageBuildFailed } from './docker.ts'

export const buildOutputLimit = 200

/** Keeps the last lines of a build's output, for the transcript of a Run whose build failed. */
export function buildOutput(limit = buildOutputLimit) {
  const lines: string[] = []
  let omitted = 0
  return {
    add(text: string) {
      for (const line of text.split('\n')) {
        if (!line.trim()) continue
        lines.push(line.trimEnd())
        if (lines.length > limit) {
          lines.shift()
          omitted++
        }
      }
    },
    failure(message: string) {
      return Object.assign(new ImageBuildFailed(message), { output: [...lines], omitted })
    },
  }
}
