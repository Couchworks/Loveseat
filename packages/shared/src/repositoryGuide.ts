export const loveseatRepo = 'Couchworks/Loveseat'

export const repositoryGuidePath = 'docs/repository.md'

export const repositoryGuideUrl = `https://github.com/${loveseatRepo}/blob/main/${repositoryGuidePath}`

export const repositorySchemaNames = ['preview', 'captures'] as const
export type RepositorySchemaName = (typeof repositorySchemaNames)[number]

export const repositorySchemaPath = (name: RepositorySchemaName) => `docs/schemas/${name}.schema.json`

export const repositorySchemaUrl = (name: RepositorySchemaName) =>
  `https://raw.githubusercontent.com/${loveseatRepo}/main/${repositorySchemaPath(name)}`
