import {
  defaultFlow,
  personaFileSchema,
  personaSlugSchema,
  type Persona,
  type PersonaPhase,
  type PhaseKey,
} from '@loveseat/shared'
import { parse } from 'yaml'
import type { z } from 'zod'
import type { FolderFile } from '../github/client.ts'

const maxBytes = 8 * 1024

/** Why a file is no Persona, worded for the people who wrote it. */
export class InvalidPersona extends Error {}

const problemOf = ({ issues }: z.ZodError) =>
  issues.map(({ path, message }) => (path.length > 0 ? `${path.join('.')}: ${message}` : message)).join('. ')

function frontmatterOf(text: string): unknown {
  try {
    return parse(text)
  } catch (error) {
    throw new InvalidPersona(`Its frontmatter isn't valid YAML: ${(error as Error).message.split('\n')[0]}`)
  }
}

const phaseCalled = (heading: string): PhaseKey | undefined =>
  defaultFlow.find((phase) => phase.name.toLowerCase() === heading.toLowerCase())?.key

function sectionsOf(texts: string[], phases: PersonaPhase[]) {
  const sections: Persona['sections'] = {}
  for (const text of texts) {
    const [heading, ...lines] = text.split('\n')
    const phase = phases.find((one) => one === phaseCalled(heading.trim()))
    if (!phase) throw new InvalidPersona(`Its section "${heading.trim()}" isn't one of the Phases it lists`)
    if (sections[phase] !== undefined) throw new InvalidPersona(`It has two sections "${heading.trim()}"`)
    sections[phase] = lines.join('\n').trim()
  }
  return sections
}

/** Reads a `<slug>.md`: frontmatter, general instructions, then a `## <Phase name>` section for each Phase that has one. */
export function parsePersona({ name: file, text }: FolderFile): Persona {
  const slug = personaSlugSchema.safeParse(file.replace(/\.md$/, ''))
  if (!slug.success) throw new InvalidPersona(problemOf(slug.error))
  if (text === null) throw new InvalidPersona("It isn't a text file")
  if (Buffer.byteLength(text) > maxBytes) throw new InvalidPersona('It is larger than 8 KB')
  const parts = text.replaceAll('\r\n', '\n').match(/^\uFEFF?---\n([\s\S]*?)\n---[ \t]*(?:\n([\s\S]*))?$/)
  if (!parts) throw new InvalidPersona('It has no frontmatter between two --- lines at its top')
  const frontmatter = personaFileSchema.safeParse(frontmatterOf(parts[1]))
  if (!frontmatter.success) throw new InvalidPersona(problemOf(frontmatter.error))
  const { name, phases, level = null } = frontmatter.data
  const [instructions, ...sections] = (parts[2] ?? '').split(/^## /m)
  return {
    slug: slug.data,
    name,
    phases,
    level,
    instructions: instructions.trim(),
    sections: sectionsOf(sections, phases),
  }
}
