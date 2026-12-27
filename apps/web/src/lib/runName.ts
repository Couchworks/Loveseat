import type { Run } from '@loveseat/shared'

/** The Agent a Run played and the Persona that shaped it; a Persona that joined a Panel is the Agent itself. */
function agentOf({ role, persona, part }: Pick<Run, 'role' | 'persona' | 'part'>) {
  const agent = role ?? (part ? 'Builder' : null)
  return persona && agent !== persona ? [agent, persona].filter(Boolean).join(' · ') : agent
}

/** The Agent a Run played, with the Part it builds: `Builder · UI Designer · Part 2: Web page`. */
export const runRoleLabel = (run: Pick<Run, 'role' | 'persona' | 'part'>) =>
  run.part ? `${agentOf(run)} · Part ${run.part.number}: ${run.part.title}` : agentOf(run)

/** The Agent a Run played and where: `Robust Planner on LOVE-16`, `Builder on LOVE-11 · Part 2`. */
export const runWorkItemLabel = (run: Pick<Run, 'role' | 'persona' | 'part' | 'workItemKey'>) => {
  const agent = agentOf(run)
  const part = run.part ? ` · Part ${run.part.number}` : ''
  return `${agent ? `${agent} ` : ''}on ${run.workItemKey}${part}`
}
