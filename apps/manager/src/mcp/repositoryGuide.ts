import { readFile } from 'node:fs/promises'
import { repositoryGuideUrl } from '@loveseat/shared'
import { FlowRefused } from '../flow/context.ts'

const guideFile = new URL('../../../../docs/repository.md', import.meta.url)

// Read on each call rather than at startup: CI never builds the image, so an image that ships without the guide
// must cost an Agent one step, not crash the manager.
export async function readRepositoryGuide() {
  try {
    return await readFile(guideFile, 'utf8')
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
    throw new FlowRefused(`This Loveseat has no Repository guide built in; read it at ${repositoryGuideUrl}`)
  }
}
