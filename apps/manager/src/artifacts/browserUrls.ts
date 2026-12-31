import type { Attachment, Contribution } from '@loveseat/shared'
import { artifactUrlPattern, isPrivateAttachmentUrl } from './uploads.ts'

const unknownFile = '(a private attachment Loveseat has no record of)'

export const attachmentContentPath = (id: number) => `/api/attachments/${id}/content`

/**
 * Turns the Worker's private URLs into the manager's own route before they reach the browser, which can't
 * read them otherwise. Every endpoint that returns attachments or Contributions must go through this.
 * Absolute, because a guide's `screenshot` and `video` must parse as URLs.
 */
export function browserUrls(publicUrl: string, artifactsUrl: string | null, attachments: Attachment[]) {
  const routed = new Map(
    attachments
      .filter((attachment) => isPrivateAttachmentUrl(attachment.url))
      .map((attachment) => [attachment.url, `${publicUrl}${attachmentContentPath(attachment.id)}`]),
  )

  const url = (stored: unknown) =>
    typeof stored === 'string' && isPrivateAttachmentUrl(stored) ? (routed.get(stored) ?? null) : stored

  // Longest first, so one name that starts another's isn't replaced inside it.
  const known = [...routed].sort(([a], [b]) => b.length - a.length)
  const unknown = artifactsUrl && artifactUrlPattern(artifactsUrl, 'private/')
  const markdown = (text: string) => {
    const done = known.reduce((rewritten, [from, to]) => rewritten.replaceAll(from, to), text)
    return unknown ? done.replace(unknown, unknownFile) : done
  }

  function fields(stored: Contribution['fields']): Contribution['fields'] {
    if (!Array.isArray(stored.checks)) return stored
    const checks = stored.checks.map((check: unknown) => {
      if (typeof check !== 'object' || check === null) return check
      const { screenshot, video } = check as { screenshot?: unknown; video?: unknown }
      return {
        ...check,
        ...(screenshot !== undefined && { screenshot: url(screenshot) }),
        ...(video !== undefined && { video: url(video) }),
      }
    })
    return { ...stored, checks }
  }

  return {
    attachment: (attachment: Attachment): Attachment => ({
      ...attachment,
      url: routed.get(attachment.url) ?? attachment.url,
    }),
    contribution: (contribution: Contribution): Contribution => ({
      ...contribution,
      markdown: markdown(contribution.markdown),
      fields: fields(contribution.fields),
    }),
  }
}
