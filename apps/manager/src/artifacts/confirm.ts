import type { RunRow } from '../db/schema.ts'
import { FlowRefused, type FlowContext } from '../flow/context.ts'
import type { NewAttachment } from './attachments.ts'
import { attachmentKey, attachmentNameProblem } from './uploads.ts'

/** Checks that each URL is a file this Run uploaded to the Worker, and what the Worker holds there. */
export async function confirmAttachments(context: FlowContext, run: RunRow, urls: string[]): Promise<NewAttachment[]> {
  const unique = [...new Set(urls)]
  if (unique.length === 0) return []
  const { artifacts: config } = context.config
  if (!config || !context.artifacts) {
    throw new FlowRefused('Loveseat has no artifacts Worker: finish again without screenshots or attachments.')
  }
  const prefixes = [false, true].map((isPrivate) => `${config.url}/${attachmentKey(run.id, '', isPrivate)}`)
  const files: NewAttachment[] = []
  for (const url of unique) {
    const prefix = prefixes.find((candidate) => url.startsWith(candidate))
    const name = prefix ? url.slice(prefix.length) : ''
    if (!name || attachmentNameProblem(name)) {
      throw new FlowRefused(`${url} is no file of this Run: take its URL from attachment_upload_url.`)
    }
    let stored
    try {
      stored = await context.artifacts.stat(url)
    } catch (error) {
      throw new FlowRefused(`Loveseat could not check ${name}: ${(error as Error).message} Call finish again.`)
    }
    if (!stored) {
      throw new FlowRefused(`${name} is not uploaded: PUT it to the URL attachment_upload_url gave, then finish again.`)
    }
    files.push({ name, url, ...stored })
  }
  return files
}
