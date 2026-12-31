import { capturesPath, type PhaseKey, type Preview, previewBuildPath } from '@loveseat/shared'
import type { FlowContext } from '../flow/context.ts'
import { previewOf, type WorkItemWithProject } from '../workItems/store.ts'
import { tryGitHub } from './context.ts'

const short = (sha: string) => sha.slice(0, 7)

const sourceOf = (preview: Preview) =>
  preview.source === 'ci'
    ? `deployed by the Project's CI${preview.sha ? ` from ${short(preview.sha)}` : ''}`
    : 'uploaded by a Showcaser'

async function headOf(context: FlowContext, { item, project }: WorkItemWithProject) {
  if (!item.prNumber) return null
  const ref = { installationId: project.installationId, repo: project.repo }
  const facts = await tryGitHub(context, `read ${project.repo}#${item.prNumber}`, (github) =>
    github.pullRequest(ref, item.prNumber!),
  )
  return facts?.headSha ?? null
}

/** Where the branch can be seen running; in Showcase, also which Preview to use, and how to wait for or make one. */
export async function previewText(context: FlowContext, found: WorkItemWithProject, phase: PhaseKey) {
  const preview = previewOf(found.item)
  if (phase !== 'showcase') return preview ? `${preview.url} (${sourceOf(preview)})` : '_None yet._'
  if (found.project.previews === 'captures') {
    return `**Captures:** this Project has no Preview. Its repository declares a command in \`${capturesPath}\` that makes screenshots and videos: run it as your instructions say.`
  }

  // A CI Preview of the pull request's head wins; when GitHub can't say what the head is, the latest one counts.
  const head = await headOf(context, found)
  if (preview?.source === 'ci' && (head === null || preview.sha === head)) {
    return `**Preview:** ${preview.url}\n\nThe Project's CI deployed it from the head of the pull request: use it, and build nothing.`
  }
  const headText = head ? ` (${short(head)})` : ''
  if (found.project.previews === 'ci') {
    return `The Project's CI deploys its Previews, and none is deployed from the head commit${headText} yet. Wait for it: call read_work_item again about every 30 seconds, for up to 5 minutes. If none comes, finish with every check \`not_checked\`, \`preview\` null, and say so.`
  }
  const build = context.config.artifacts?.previewHostSuffix
    ? `when the branch has \`${previewBuildPath}\`, run its \`build\` from the root of your clone and publish its \`dir\` with preview_upload, building nothing else; if that build fails, finish with every check \`not_checked\`, \`preview\` null and the error. Without the file, build the site on the branch with the Project's own build (its README or package.json says how) and publish the built folder with preview_upload. Either way, preview_upload gives the Preview's URL.`
    : 'finish with every check `not_checked` and `preview` null: Loveseat takes no uploaded Preview, as it has no PREVIEW_HOST_SUFFIX.'
  if (preview?.source === 'ci') {
    return `The Project's CI deployed a Preview from an older commit (${preview.sha ? short(preview.sha) : 'unknown'}), so it may be deploying the head${headText} now: call read_work_item again in a minute, up to three times. If none comes, ${build}`
  }
  return `The Project's CI deploys no Preview of this branch: ${build}`
}
