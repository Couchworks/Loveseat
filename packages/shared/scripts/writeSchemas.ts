import { writeFile } from 'node:fs/promises'
import { repositorySchemaNames, repositorySchemaPath } from '../src/repositoryGuide.ts'
import { repositorySchemaText } from '../src/repositorySchemas.ts'

for (const name of repositorySchemaNames) {
  const path = repositorySchemaPath(name)
  await writeFile(new URL(`../../../${path}`, import.meta.url), repositorySchemaText(name))
  console.log(`Wrote ${path}`)
}
