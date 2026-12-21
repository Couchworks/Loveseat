import { FlaskConical } from 'lucide-react'

/** Says the page runs on sample data, in the header's flow so it never covers content in a screenshot. */
export function SampleMarker({ className = '' }: { className?: string }) {
  return (
    <span
      title="Sample data in your browser. Changes last until you reload."
      className={`text-muted-foreground inline-flex shrink-0 items-center gap-1.5 rounded-md border border-dashed px-2 py-0.5 text-xs ${className}`}
    >
      <FlaskConical aria-hidden className="size-3.5" />
      <span>
        <span className="hidden sm:inline">Preview · </span>sample data
      </span>
    </span>
  )
}
