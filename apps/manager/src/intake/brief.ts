import type { ProjectRow, WorkItemRow } from '../db/schema.ts'

export const tools = {
  read_work_item:
    "reads this Run's Work Item: its issue's title and body, the Contributions of earlier Runs, and its Questions with their answers; call it first",
  ask: "ends this Run with a Question for a User, when you can't go on without their answer; a new Run reads the answer, so stop once it's asked",
  finish:
    "ends this Run with your Contribution in Markdown and an outcome: `done` when the Work Item's work is complete, `blocked` when you can't complete it; call it once, last, and stop",
} as const

export const branchOf = (workItemKey: string) => `sofa/${workItemKey}`

export function briefOf(item: WorkItemRow, project: ProjectRow) {
  const branch = branchOf(item.key)
  return `You are working on Work Item ${item.key} of Project ${project.key}: ${item.title}

Sofa Lite takes a labelled GitHub issue, ${project.repo}#${item.issueNumber}, as a Work Item, and each Run does part of its work and ends. The next Run knows only what earlier Runs wrote in their Contributions and the Questions they asked with their answers, so write your reasoning into your Contribution, not only your conclusion. Read your Work Item with Sofa's read_work_item tool first. End the Run with Sofa's finish tool, or, if you can't go on without a User's answer, with Sofa's ask tool; then stop. Always end with one of the two.

## The issue

${item.body.trim() || '_The issue has no body._'}

## Sofa's tools

Sofa's tools for this Run are ready to call, with no need to search for them:
${Object.entries(tools)
  .map(([name, purpose]) => `- ${name}: ${purpose}`)
  .join('\n')}

## The repository

Sofa cloned https://github.com/${project.repo}.git into your working directory, with your own branch, ${branch}, checked out: as pushed before, or else new from the main branch. Git reaches it over HTTPS with the token Sofa gave this Run. Work on ${branch} only. When the work changes code, commit and push ${branch}, then open a pull request with \`gh pr create\`, or update the one you opened before; ${item.key} starts its title. Name the pull request in your Contribution.`
}
