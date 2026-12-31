import type { IntakeContext } from '../intake/context.ts'
import { findProject } from '../projects/store.ts'
import type { WorkItemWithProject } from '../workItems/store.ts'
import { exactCopyFinder, type ExactCopy } from './exactCopies.ts'

/** `retryable` when the check couldn't be done, so doing it again may pass; not after a match. */
export type ExactCopyProblem = { message: string; retryable: boolean }

const listedAtMost = 20

const retryable = (message: string): ExactCopyProblem => ({ message, retryable: true })

function copiesText(projectKey: string, branch: string, copies: ExactCopy[]) {
  const files = new Set(copies.map((copy) => copy.privatePath)).size
  const items = copies
    .slice(0, listedAtMost)
    .map((copy) => `- \`${copy.privatePath}\`, in commit \`${copy.commit.slice(0, 7)}\` at \`${copy.path}\``)
  if (copies.length > listedAtMost) items.push(`- and ${copies.length - listedAtMost} more`)
  return [
    `${files} private ${files === 1 ? 'file' : 'files'} of \`${projectKey}\` ${files === 1 ? 'is' : 'are'} in the history of \`${branch}\` on GitHub:`,
    items.join('\n'),
    `The branch \`${branch}\` is already on GitHub with these files in its history. Delete the branch on GitHub (and any pull request from it); rewriting the history locally is not enough.`,
  ].join('\n\n')
}

/**
 * Whether a Project's private files were committed unchanged to any of the branches. It fails closed: when the files
 * can't be listed or GitHub can't be read, that is a problem too. Projects without private files cost nothing.
 */
export async function exactCopyProblem(
  context: IntakeContext,
  found: WorkItemWithProject,
  branches: string[],
): Promise<ExactCopyProblem | null> {
  const project = findProject(context.db, found.project.id)
  if (!project?.privateFiles) return null
  let files
  try {
    files = await context.listings.ensure(project)
  } catch (error) {
    return retryable(
      `Loveseat couldn't list the private files of \`${project.key}\` to check the branches for them. ${(error as Error).message} Retry checks them again.`,
    )
  }
  if (files.length === 0) return null
  if (!context.github) return retryable('Loveseat has no GitHub App, so it cannot check the branch for private files.')

  const copiesOn = exactCopyFinder(
    context.github,
    { installationId: project.installationId, repo: project.repo },
    files,
  )
  const matches: string[] = []
  for (const branch of branches) {
    try {
      const copies = await copiesOn(branch)
      if (copies.length > 0) matches.push(copiesText(project.key, branch, copies))
    } catch (error) {
      return retryable(
        `Loveseat couldn't check \`${branch}\` for private files: ${(error as Error).message}. Retry checks it again.`,
      )
    }
  }
  if (matches.length === 0) return null
  const redo =
    'Then run Implement again, with Retry, Send back or Run again, whichever the Work Item offers: its Builders start afresh and open a new pull request.'
  return { message: [...matches, redo].join('\n\n'), retryable: false }
}
