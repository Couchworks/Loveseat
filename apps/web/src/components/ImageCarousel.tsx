import type { Attachment } from '@loveseat/shared'
import { useState, type KeyboardEvent } from 'react'
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/Dialog'
import { CarouselStepBar } from './CarouselStepBar'
import { CarouselThumbnails } from './CarouselThumbnails'
import { stepIndex } from './stepIndex'

export function ImageCarousel({ images }: { images: Pick<Attachment, 'id' | 'url' | 'name'>[] }) {
  const [index, setIndex] = useState(0)
  const [open, setOpen] = useState(false)
  const current = Math.min(index, images.length - 1)
  const image = images[current]
  const step = (delta: 1 | -1) => setIndex(stepIndex(current, delta, images.length))

  const onArrowKey = (event: KeyboardEvent) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    event.preventDefault()
    step(event.key === 'ArrowLeft' ? -1 : 1)
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <div
        role="group"
        aria-roledescription="carousel"
        aria-label="Images"
        onKeyDown={onArrowKey}
        className="flex min-w-0 flex-col gap-2"
      >
        <DialogTrigger
          aria-label={`Open ${image.name} large`}
          className="focus-visible:ring-ring/50 flex h-64 items-center self-start rounded-lg outline-none focus-visible:ring-3"
        >
          <img
            src={image.url}
            alt=""
            loading="lazy"
            className="max-h-64 max-w-full cursor-zoom-in rounded-lg border object-contain object-left"
          />
        </DialogTrigger>
        <CarouselStepBar position={current + 1} total={images.length} name={image.name} live={!open} onStep={step} />
        <CarouselThumbnails images={images} current={current} onSelect={setIndex} />
      </div>
      {/* Outside the group: React events bubble through portals, so nesting would step twice per key. */}
      <DialogContent onKeyDown={onArrowKey} className="max-h-[95svh] w-[min(95vw,1312px)] overflow-auto sm:max-w-none">
        <DialogTitle className="pr-8">{image.name}</DialogTitle>
        <CarouselStepBar position={current + 1} total={images.length} name={image.name} live onStep={step} />
        <img src={image.url} alt={image.name} className="max-w-full rounded-lg border" />
      </DialogContent>
    </Dialog>
  )
}
