import type { FlowContext } from '../flow/context.ts'
import { reload } from '../flow/reload.ts'
import { startPhase } from '../flow/startPhase.ts'
import type { IssueLink } from '../github/client.ts'
import { linkText, sameIssue } from '../github/issueLinks.ts'
import { projectsOfRepo } from '../projects/store.ts'
import { findWorkItem, findWorkItemOfIssue, heldWorkItems, setFlow } from '../workItems/store.ts'
import { tryGitHub } from './context.ts'
import { hasLabel } from './labels.ts'

export const checkingReason = "Loveseat is checking this issue's blockers on GitHub."
const unreadableReason =
  "Loveseat couldn't read this issue's blockers from GitHub. Adding the label again checks again."
const unlabeledReason = (label: string) =>
  `Its blockers are clear, but its issue no longer has the \`${label}\` label: add it again to start Triage.`

const joined = (texts: string[]) =>
  texts.length === 1 ? texts[0] : `${texts.slice(0, -1).join(', ')} and ${texts.at(-1)}`

function blockedReason(homeRepo: string, open: IssueLink[]) {
  const names = joined(open.map((link) => linkText(link, homeRepo)))
  const after = open.length === 1 ? 'it closes or its link is removed' : 'they close or their links are removed'
  return `Blocked by ${names}, still open. Triage starts once ${after}.`
}

/**
 * Starts Triage of a Work Item waiting on its blockers once GitHub lists none open and its issue still has the
 * Project's label; otherwise it keeps waiting, with a reason saying on what. `cleared` names an issue an event just
 * said was closed or unlinked.
 */
export async function checkBlockers(context: FlowContext, workItemId: number, cleared?: IssueLink) {
  const found = findWorkItem(context.db, workItemId)
  if (found?.item.status !== 'waiting_blocker') return
  if (!context.github) return startPhase(context, found, 'triage')
  const { item, project } = found
  const issue = { installationId: project.installationId, repo: project.repo, issueNumber: item.issueNumber }
  const listed = await tryGitHub(context, `read the blockers of ${item.key}`, (github) => github.openBlockers(issue))
  // GitHub's list can lag the event that named this blocker closed or unlinked, and no later event would free it.
  const open = listed?.filter((link) => !(cleared && sameIssue(link, cleared)))
  const current = reload(context, found)
  if (current.item.status !== 'waiting_blocker') return
  // Nothing awaits between the reload and `openPhase`, so a check racing this one finds it running.
  if (open?.length === 0 && hasLabel(current.item.labels, project.label)) return startPhase(context, current, 'triage')
  const waitReason = !open
    ? unreadableReason
    : open.length === 0
      ? unlabeledReason(project.label)
      : blockedReason(project.repo, open)
  if (waitReason === current.item.waitReason) return
  setFlow(context.db, item.id, 'waiting_blocker', { phase: 'triage', waitReason })
  await context.refresh(item.id)
}

/** Checks the held Work Items the closed issue blocks, or every held one when GitHub can't say which. */
export async function blockerClosed(context: FlowContext, installationId: number, repo: string, number: number) {
  const held = heldWorkItems(context.db)
  if (held.length === 0) return
  const closed = { repo, number }
  const blocked = await tryGitHub(context, `read the issues ${repo}#${number} blocks`, (github) =>
    github.blockedIssues({ installationId, repo, issueNumber: number }),
  )
  // Another installation's issues may be private to this installation's token, so GitHub's list can't rule them out.
  const affected = held.filter(
    ({ item, project }) =>
      !blocked ||
      project.installationId !== installationId ||
      blocked.some((link) => sameIssue(link, { repo: project.repo, number: item.issueNumber })),
  )
  await Promise.all(affected.map(({ item }) => context.checkBlockers(item.id, closed)))
}

/** A "blocked by" link of `blocked` was added or, naming `removed`, removed. */
export async function dependenciesChanged(context: FlowContext, blocked: IssueLink, removed?: IssueLink) {
  const items = projectsOfRepo(context.db, blocked.repo).flatMap(
    (project) => findWorkItemOfIssue(context.db, project, blocked.number) ?? [],
  )
  await Promise.all(
    items.filter((item) => item.status === 'waiting_blocker').map((item) => context.checkBlockers(item.id, removed)),
  )
}

/** Catches up on the events missed while the manager was down. */
export async function recheckHeld(context: FlowContext) {
  await Promise.all(
    heldWorkItems(context.db).map(({ item }) =>
      context.checkBlockers(item.id).catch((error) => console.error(`Blockers of ${item.key}:`, error)),
    ),
  )
}
