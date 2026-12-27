import { builtInPersonas, type InvalidPersonaFile, type Persona } from '@loveseat/shared'
import type { FolderFile } from '../github/client.ts'
import { InvalidPersona, parsePersona } from './parsePersona.ts'

const bySlug = (a: Persona, b: Persona) => (a.slug < b.slug ? -1 : 1)
const sameName = (a: Persona, b: Persona) => a.slug !== b.slug && a.name.toLowerCase() === b.name.toLowerCase()

const overBuiltIns = (own: Persona[]) => [
  ...own,
  ...builtInPersonas.filter((builtIn) => !own.some(({ slug }) => slug === builtIn.slug)),
]

/** The repository's Personas on top of the Built-in ones; a Built-in stays where the file of its slug is invalid. */
export function mergePersonas(files: FolderFile[]) {
  const invalid: InvalidPersonaFile[] = []
  let own: Persona[] = []
  for (const file of files) {
    try {
      own.push(parsePersona(file))
    } catch (error) {
      if (!(error instanceof InvalidPersona)) throw error
      invalid.push({ file: file.name, problem: error.message })
    }
  }
  own.sort(bySlug)
  // Leaving a file out can bring back the Built-in it replaced, whose name may clash with another file's.
  for (;;) {
    const clashing = own.findLast((persona) => overBuiltIns(own).some((other) => sameName(persona, other)))
    if (!clashing) break
    own = own.filter((persona) => persona !== clashing)
    invalid.push({ file: `${clashing.slug}.md`, problem: `Another Persona is already called ${clashing.name}` })
  }
  return {
    personas: overBuiltIns(own).sort(bySlug),
    invalid: invalid.sort((a, b) => (a.file < b.file ? -1 : 1)),
  }
}
