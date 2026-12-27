import {
  choosePersona,
  personaLabelPrefix,
  personaSlugs,
  takesPersona,
  type Persona,
  type PersonaChoice,
  type PhaseKey,
} from '@loveseat/shared'
import { catalogueOf } from '../personas/catalogue.ts'
import type { WorkItemWithProject } from '../workItems/store.ts'
import type { FlowContext } from './context.ts'

// A label may hold any text, and the note lands in a comment on GitHub.
const asCode = (text: string) => `\`${text.replaceAll('`', "'")}\``

function noteOf({ persona, passedOver, unknown }: PersonaChoice, repositoryRead: boolean) {
  const lines = [
    ...(repositoryRead ? [] : ["GitHub couldn't be read, so only the Built-in Personas could be used."]),
    ...passedOver.map(
      (one) => `${one.name} was passed over for ${persona!.name}: at most one Persona applies to a Phase.`,
    ),
    ...unknown.map((slug) => `The label ${asCode(personaLabelPrefix + slug)} names no Persona, so it was ignored.`),
  ]
  return lines.length > 0 ? lines.join('\n') : null
}

/** The Persona for a new attempt at the Phase. Only a `persona:` label makes it ask GitHub. */
export async function personaFor(
  context: FlowContext,
  { item, project }: WorkItemWithProject,
  phase: PhaseKey,
): Promise<{ persona: Persona | null; personaNote: string | null }> {
  if (!takesPersona(phase) || personaSlugs(item.labels).length === 0) return { persona: null, personaNote: null }
  const { personas, repositoryRead } = await catalogueOf(context.github, project)
  const choice = choosePersona(personas, item.labels, phase)
  return { persona: choice.persona, personaNote: noteOf(choice, repositoryRead) }
}
