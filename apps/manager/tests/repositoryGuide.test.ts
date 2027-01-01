import { readFileSync } from 'node:fs'
import {
  builtInPersonas,
  capturesPath,
  filesTarget,
  personaLabelPrefix,
  previewBuildPath,
  projectPreviews,
  repositoryGuidePath,
  repositorySchemaNames,
  repositorySchemaUrl,
  skillLabelPrefix,
} from '@loveseat/shared'
import { expect, it } from 'vitest'
import { buildTimeoutMs, projectDockerfilePath } from '../src/executor/projectDockerfile.ts'

const guide = readFileSync(new URL(`../../../${repositoryGuidePath}`, import.meta.url), 'utf8')

// Catches the common drift, a renamed path or a new mode; Review still checks that each rule is true.
it('names every path, Previews mode, label and Built-in Persona the code declares', () => {
  const named = [
    previewBuildPath,
    capturesPath,
    projectDockerfilePath,
    `\`${filesTarget}\``,
    `${buildTimeoutMs / 60_000} minutes`,
    ...projectPreviews.map((mode) => `\`${mode}\``),
    `\`${personaLabelPrefix}<slug>\``,
    `\`${skillLabelPrefix}<slug>\``,
    ...builtInPersonas.map(({ slug }) => `\`${slug}\``),
    ...repositorySchemaNames.map(repositorySchemaUrl),
  ]
  expect(named.filter((text) => !guide.includes(text))).toEqual([])
})
