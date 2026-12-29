import { parse } from 'yaml'
import type { z } from 'zod'

/** Why a file's frontmatter can't be read, worded for the people who wrote it. */
export class InvalidFrontmatter extends Error {}

export const problemOf = ({ issues }: z.ZodError) =>
  issues.map(({ path, message }) => (path.length > 0 ? `${path.join('.')}: ${message}` : message)).join('. ')

function yamlOf(text: string): unknown {
  try {
    return parse(text)
  } catch (error) {
    throw new InvalidFrontmatter(`Its frontmatter isn't valid YAML: ${(error as Error).message.split('\n')[0]}`)
  }
}

/** Splits a Markdown file into the YAML between two `---` lines at its top and the body after them. */
export function frontmatterOf(text: string): { frontmatter: unknown; body: string } {
  const parts = text.replaceAll('\r\n', '\n').match(/^\uFEFF?---\n([\s\S]*?)\n---[ \t]*(?:\n([\s\S]*))?$/)
  if (!parts) throw new InvalidFrontmatter('It has no frontmatter between two --- lines at its top')
  return { frontmatter: yamlOf(parts[1]), body: parts[2] ?? '' }
}
