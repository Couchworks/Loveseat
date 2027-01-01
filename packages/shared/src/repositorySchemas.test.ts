import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { repositorySchemaNames, repositorySchemaPath } from './repositoryGuide.ts'
import { repositorySchemas, repositorySchemaText } from './repositorySchemas.ts'

it.each(repositorySchemaNames)('commits the current JSON Schema of %s, taking $schema and every field', (name) => {
  const path = repositorySchemaPath(name)
  const committed = readFileSync(new URL(`../../../${path}`, import.meta.url), 'utf8')
  expect(committed, `${path} is out of date: run \`pnpm schemas\``).toBe(repositorySchemaText(name))

  const { shape } = repositorySchemas[name].schema
  const schema = JSON.parse(committed) as {
    required: string[]
    properties: Record<string, { description?: string }>
  }
  expect(schema.required).toEqual(Object.keys(shape))
  expect(Object.keys(schema.properties)).toEqual(['$schema', ...Object.keys(shape)])
  for (const property of Object.values(schema.properties)) expect(property.description).toBeTruthy()
})
