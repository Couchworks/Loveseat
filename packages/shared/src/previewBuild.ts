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

const commandSchema = z.string().trim().min(1)

export const previewBuildSchema = z
  .object({
    build: commandSchema.describe(
      "A shell command the Showcaser runs from the root of a fresh clone of the Work Item's branch. It does its own install.",
    ),
    dir: relativeDirSchema.describe(
      'The folder, relative to the repository root, that holds the static site once build succeeds. Not absolute, and no .. in it.',
    ),
  })
  .describe("How the Showcaser builds this repository's Preview.")
export type PreviewBuild = z.infer<typeof previewBuildSchema>

export const capturesSchema = z
  .object({
    run: commandSchema.describe(
      "A shell command the Showcaser runs from the root of a fresh clone of the Work Item's branch, with arguments after -- that say what to capture, as the repository's AGENTS.md describes. It does its own install.",
    ),
    dir: relativeDirSchema.describe(
      'The folder, relative to the repository root, that holds the screenshots and videos once run succeeds: PNG, JPEG or WebP images and MP4 or WebM videos, 20 MB each at most. Not absolute, and no .. in it.',
    ),
  })
  .describe('How the Showcaser makes screenshots and videos of this repository, for a Project without a Preview.')
export type Captures = z.infer<typeof capturesSchema>
