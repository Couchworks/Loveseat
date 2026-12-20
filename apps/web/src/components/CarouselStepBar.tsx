import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/Button'

export function CarouselStepBar({
  position,
  total,
  name,
  live,
  onStep,
}: {
  position: number
  total: number
  name: string
  live: boolean
  onStep: (delta: 1 | -1) => void
}) {
  return (
    <div className="flex min-w-0 items-center gap-2">
      <Button variant="outline" size="icon" aria-label="Previous image" onClick={() => onStep(-1)}>
        <ChevronLeft aria-hidden />
      </Button>
      <p
        title={name}
        aria-live={live ? 'polite' : undefined}
        aria-atomic={live ? true : undefined}
        className="text-muted-foreground min-w-0 truncate text-xs"
      >
        <span className="tabular-nums">
          {position} / {total}
        </span>{' '}
        · {name}
      </p>
      <Button variant="outline" size="icon" aria-label="Next image" onClick={() => onStep(1)}>
        <ChevronRight aria-hidden />
      </Button>
    </div>
  )
}
