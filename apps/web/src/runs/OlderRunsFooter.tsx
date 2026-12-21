import { LoaderCircle } from 'lucide-react'
import { useRef } from 'react'
import { Problem } from '@/components/Problem'
import { Button } from '@/components/ui/Button'

export function OlderRunsFooter({
  shown,
  hasMore,
  loading,
  error,
  onLoadMore,
}: {
  shown: number
  hasMore: boolean
  loading: boolean
  error: unknown
  onLoadMore: () => Promise<{ hasNextPage: boolean }>
}) {
  const endRef = useRef<HTMLParagraphElement>(null)

  // The button vanishes once the oldest Run is loaded; move focus to the status line instead of losing it to <body>.
  const loadMore = async () => {
    const result = await onLoadMore()
    if (!result.hasNextPage) endRef.current?.focus()
  }

  return (
    <div className="flex flex-col items-center gap-2">
      {hasMore && (
        // Focusable while disabled, so keyboard focus stays on the button through the load.
        <Button variant="outline" focusableWhenDisabled disabled={loading} onClick={() => void loadMore()}>
          {loading ? (
            <>
              <LoaderCircle className="animate-spin" aria-hidden />
              Loading older Runs…
            </>
          ) : (
            'Show older Runs'
          )}
        </Button>
      )}
      <Problem error={error} />
      <p ref={endRef} tabIndex={-1} aria-live="polite" className="text-muted-foreground text-sm outline-none">
        {hasMore ? `Showing ${shown} Runs` : `Showing all ${shown} Runs`}
      </p>
    </div>
  )
}
