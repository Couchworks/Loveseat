import { ExternalLink } from 'lucide-react'

export function PreviewLink({ url }: { url: string }) {
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className="inline-flex items-center gap-1 font-medium break-all underline-offset-4 hover:underline"
    >
      {url}
      <ExternalLink aria-hidden className="size-3.5 shrink-0" />
    </a>
  )
}
