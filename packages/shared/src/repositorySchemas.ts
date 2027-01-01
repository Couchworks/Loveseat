import { z } from 'zod'
import { capturesSchema, previewBuildSchema } from './previewBuild.ts'
import { repositoryGuideUrl, repositorySchemaUrl, type RepositorySchemaName } from './repositoryGuide.ts'

export const repositorySchemas = {
  preview: { schema: previewBuildSchema, title: 'Loveseat preview build', section: 'previews' },
  captures: { schema: capturesSchema, title: 'Loveseat captures', section: 'captures' },
} as const satisfies Record<RepositorySchemaName, unknown>

/** The JSON Schema editors validate the file with, as committed in docs/schemas. */
export function repositorySchemaText(name: RepositorySchemaName) {
  const { schema, title, section } = repositorySchemas[name]
  const withSchemaKey = z
    .object({
      $schema: z.string().optional().describe('The address of this JSON Schema, for editors. Loveseat ignores it.'),
      ...schema.shape,
    })
    .describe(`${schema.description} See ${repositoryGuideUrl}#${section}`)
  const { $schema, ...rest } = z.toJSONSchema(withSchemaKey, { target: 'draft-7' })
  return `${JSON.stringify({ $schema, $id: repositorySchemaUrl(name), title, ...rest }, null, 2)}\n`
}
