import { z } from 'zod'

/** Where a repository declares the build the Showcaser runs to make its Preview. */
export const previewBuildPath = '.loveseat/preview.json'

/** Where a repository declares the command the Showcaser runs to make captures, for a Project without a Preview. */
export const capturesPath = '.loveseat/captures.json'

const isRelativeInside = (dir: string) =>
  !dir.startsWith('/') && !/^[a-zA-Z]:/.test(dir) && !dir.split(/[\\/]/).includes('..')

const relativeDirSchema = z
  .string()
  .trim()
  .min(1)
  .refine(isRelativeInside, 'Use a folder inside the repository, with no `..`')

export const previewBuildSchema = z.object({
  /** A shell command run from the root of a fresh clone; it does its own install. */
  build: z.string().trim().min(1),
  /** The folder, relative to the root, that holds the static site once `build` succeeds. */
  dir: relativeDirSchema,
})
export type PreviewBuild = z.infer<typeof previewBuildSchema>

export const capturesSchema = z.object({
  /**
   * A shell command run from the root of a fresh clone; it does its own install. The Showcaser adds arguments after
   * `--` to say what to capture, as the repository's AGENTS.md describes.
   */
  run: z.string().trim().min(1),
  /** The folder, relative to the root, that holds the screenshots and videos once `run` succeeds. */
  dir: relativeDirSchema,
})
export type Captures = z.infer<typeof capturesSchema>
