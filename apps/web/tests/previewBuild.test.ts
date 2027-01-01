import { readFileSync } from 'node:fs'
import path from 'node:path'
import { previewBuildPath, previewBuildSchema, repositorySchemaUrl } from '@loveseat/shared'
import { expect, it } from 'vitest'

const root = path.resolve(import.meta.dirname, '../../..')

// The Showcaser publishes the declared folder, so it must be where `vite build --mode sample` writes.
it("declares this repository's preview build, publishing the sample build's folder", () => {
  const file = JSON.parse(readFileSync(path.join(root, previewBuildPath), 'utf8'))
  const declared = previewBuildSchema.parse(file)
  expect(declared.dir).toBe('apps/web/dist-sample')
  expect(declared.build).toContain('build:sample')
  expect(file.$schema).toBe(repositorySchemaUrl('preview'))
})
