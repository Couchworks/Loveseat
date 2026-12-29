import {
  defaultFlow,
  personaFileSchema,
  personaSlugSchema,
  type Persona,
  type PersonaPhase,
  type PhaseKey,
} from '@loveseat/shared'
import type { FolderFile } from '../github/client.ts'
import { frontmatterOf, InvalidFrontmatter, problemOf } from '../repository/frontmatter.ts'

const maxBytes = 8 * 1024

/** Why a file is no Persona, worded for the people who wrote it. */
export class InvalidPersona extends Error {}

function splitFrontmatter(text: string) {
  try {
    return frontmatterOf(text)
  } catch (error) {
    if (error instanceof InvalidFrontmatter) throw new InvalidPersona(error.message)
    throw error
  }
}

const phaseCalled = (heading: string): PhaseKey | undefined =>
  defaultFlow.find((phase) => phase.name.toLowerCase() === heading.toLowerCase())?.key

/** The text before the first `## ` heading, then each section from its heading on; fenced code holds no headings. */
function splitAtHeadings(body: string) {
  const parts: string[][] = [[]]
  let fence: string | null = null
  for (const line of body.split('\n')) {
    const [, mark, rest] = line.match(/^ {0,3}(`{3,}(?=[^`]*$)|~{3,})(.*)$/) ?? []
    if (!fence && line.startsWith('## ')) parts.push([line.slice(3)])
    else parts.at(-1)!.push(line)
    if (!fence) fence = mark ?? null
    else if (mark?.startsWith(fence) && !rest.trim()) fence = null
  }
  return parts.map((lines) => lines.join('\n'))
}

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
  const parts = splitFrontmatter(text)
  const frontmatter = personaFileSchema.safeParse(parts.frontmatter)
  if (!frontmatter.success) throw new InvalidPersona(problemOf(frontmatter.error))
  const { name, phases, level = null } = frontmatter.data
  const [instructions, ...sections] = splitAtHeadings(parts.body)
  return {
    slug: slug.data,
    name,
    phases,
    level,
    instructions: instructions.trim(),
    sections: sectionsOf(sections, phases),
  }
}
