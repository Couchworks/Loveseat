import type { Attachment } from '@sofa-lite/shared'
import { Paperclip } from 'lucide-react'
import { sizeOf } from '@/lib/format'
import { Screenshot } from './Screenshot'

export function AttachmentList({ attachments }: { attachments: Attachment[] }) {
  if (attachments.length === 0) return null
  return (
    <ul aria-label="Attachments" className="flex flex-wrap items-end gap-3">
      {attachments.map((attachment) => (
        <li key={attachment.id} className="flex flex-col gap-1">
          {attachment.contentType.startsWith('image/') && (
            <Screenshot url={attachment.url} name={attachment.name} size="small" />
          )}
          <a
            href={attachment.url}
            className="text-muted-foreground inline-flex items-center gap-1 text-xs underline-offset-4 hover:underline"
          >
            <Paperclip aria-hidden className="size-3" />
            {attachment.name} · {sizeOf(attachment.size)}
          </a>
        </li>
      ))}
    </ul>
  )
}
