import { mediaType } from '@loveseat/shared'
import { attachmentContentTypes, attachmentNameProblem, attachmentUpload, previewUpload } from '../artifacts/uploads.ts'
import type { RunRow } from '../db/schema.ts'
import { FlowRefused, type FlowContext } from '../flow/context.ts'
import { setPreview } from '../workItems/store.ts'
import { branchOf } from './brief.ts'
import { flowOf } from './agentTools.ts'

const artifactsOf = (context: FlowContext) => {
  if (!context.config.artifacts)
    throw new FlowRefused('Loveseat has no artifacts Worker, so this Run can attach nothing.')
  return context.config.artifacts
}

const servedText = {
  public: (url: string) => `**Public URL:** ${url}

Once uploaded, the public URL shows it to anyone, GitHub comments included. Name it in finish (a check's \`screenshot\` or \`video\`, or \`attachments\`) so Loveseat keeps it with your Contribution.`,
  private: (url: string) => `**Private URL:** ${url}

Once uploaded, only Users signed in to Loveseat can open it, and you can't. Name it in finish (a check's \`screenshot\` or \`video\`, or \`attachments\`) so Loveseat keeps it with your Contribution. Never put it in the pull request, the issue, a commit or anywhere public.`,
}

/** A signed PUT URL for one file of this Run, and the URL it is served at once uploaded. */
export async function attachmentUploadUrl(context: FlowContext, run: RunRow, name: string, contentType: string) {
  const artifacts = artifactsOf(context)
  // Fixed when the URL is made: turning the setting on later doesn't move what was uploaded before.
  const isPrivate = flowOf(context, run).found.project.privateAttachments
  const type = mediaType(contentType)
  const problem = attachmentNameProblem(name)
  if (problem) throw new FlowRefused(problem)
  if (!attachmentContentTypes.includes(type)) {
    throw new FlowRefused(`Attach one of ${attachmentContentTypes.join(', ')}.`)
  }
  const { uploadUrl, url } = await attachmentUpload(artifacts, run.id, name, type, isPrivate)
  return `Upload ${name} within the hour with:

curl -fsS -X PUT -H 'content-type: ${type}' --data-binary @${name} '${uploadUrl}'

**Upload URL:** ${uploadUrl}
${servedText[isPrivate ? 'private' : 'public'](url)}`
}

/** A token for the Work Item's preview site and the command that uploads a built folder with it. */
export async function previewUploadCommand(context: FlowContext, run: RunRow, dir: string) {
  const artifacts = artifactsOf(context)
  const { item, project } = flowOf(context, run).found
  if (project.previews === 'captures') {
    throw new FlowRefused(`Project ${project.key} shows captures, not a Preview: run its capture command instead.`)
  }
  const { previewHostSuffix } = artifacts
  if (!previewHostSuffix) throw new FlowRefused('Loveseat has no PREVIEW_HOST_SUFFIX, so it takes no uploaded Preview.')
  const upload = await previewUpload({ ...artifacts, previewHostSuffix }, project.key, branchOf(item.key))
  setPreview(context.db, item.id, { url: upload.previewUrl, source: 'upload', sha: null })
  await context.refresh(item.id)
  return `Upload the built site in ${dir} within the hour with:

loveseat-upload '${dir}' '${upload.uploadUrl}' '${upload.token}'

**Preview:** ${upload.previewUrl}

It serves index.html for paths that match no file, as single-page apps need. Uploading again replaces files of the same name.`
}
