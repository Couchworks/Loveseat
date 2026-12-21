import { z } from 'zod'

/** Where a repository declares the build the Showcaser runs to make its Preview. */
export const previewBuildPath = '.loveseat/preview.json'

const isRelativeInside = (dir: string) =>
  !dir.startsWith('/') && !/^[a-zA-Z]:/.test(dir) && !dir.split(/[\\/]/).includes('..')

export const previewBuildSchema = z.object({
  /** A shell command run from the root of a fresh clone; it does its own install. */
  build: z.string().trim().min(1),
  /** The folder, relative to the root, that holds the static site once `build` succeeds. */
  dir: z.string().trim().min(1).refine(isRelativeInside, 'Use a folder inside the repository, with no `..`'),
})
export type PreviewBuild = z.infer<typeof previewBuildSchema>
