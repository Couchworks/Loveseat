import type { Attachment } from '@loveseat/shared'
import { Paperclip } from 'lucide-react'
import { sizeOf } from '@/lib/format'
import { ImageCarousel } from './ImageCarousel'
import { Screenshot } from './Screenshot'
import { Video } from './Video'

const isImage = (attachment: Attachment) => attachment.contentType.startsWith('image/')
const isVideo = (attachment: Attachment) => attachment.contentType.startsWith('video/')

export function AttachmentList({ attachments }: { attachments: Attachment[] }) {
  if (attachments.length === 0) return null
  const images = attachments.filter(isImage)
  if (images.length >= 2) {
    return (
      <div className="flex min-w-0 flex-col gap-3">
        <ImageCarousel images={images} />
        <Videos attachments={attachments} />
        <ul aria-label="Attachments" className="flex flex-wrap gap-x-4 gap-y-1">
          {attachments.map((attachment) => (
            <li key={attachment.id}>
              <AttachmentLink attachment={attachment} />
            </li>
          ))}
        </ul>
      </div>
    )
  }
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <Videos attachments={attachments} />
      <ul aria-label="Attachments" className="flex flex-wrap items-end gap-3">
        {attachments.map((attachment) => (
          <li key={attachment.id} className="flex flex-col gap-1">
            {isImage(attachment) && <Screenshot url={attachment.url} name={attachment.name} size="small" />}
            <AttachmentLink attachment={attachment} />
          </li>
        ))}
      </ul>
    </div>
  )
}

// At the small height the native controls don't fit a 16:9 video, so videos get a row of their own.
function Videos({ attachments }: { attachments: Attachment[] }) {
  const videos = attachments.filter(isVideo)
  if (videos.length === 0) return null
  return (
    <div className="flex flex-wrap items-start gap-3">
      {videos.map((video) => (
        <Video key={video.id} url={video.url} name={video.name} />
      ))}
    </div>
  )
}

function AttachmentLink({ attachment }: { attachment: Attachment }) {
  return (
    <a
      href={attachment.url}
      className="text-muted-foreground inline-flex items-center gap-1 text-xs underline-offset-4 hover:underline"
    >
      <Paperclip aria-hidden className="size-3" />
      {attachment.name} · {sizeOf(attachment.size)}
    </a>
  )
}
