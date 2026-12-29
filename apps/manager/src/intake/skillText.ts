import type { Skill } from '@loveseat/shared'
import type { WorkItemRow } from '../db/schema.ts'

/** The skill a Skill Runner runs, or nothing for every other Run. */
export function skillText(skill: Skill | null) {
  if (!skill) return ''
  return `## The skill

**${skill.name}**, at \`${skill.path}\`: ${skill.description}

The issue's description is the skill's input.`
}

export const skillRunNote = ({ kind }: WorkItemRow) =>
  kind === 'skill' ? " This Work Item runs one of the Project's own skills, so it has no Triage, Spec or Plan." : ''
