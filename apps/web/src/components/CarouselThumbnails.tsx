import type { Attachment } from '@loveseat/shared'

export function CarouselThumbnails({
  images,
  current,
  onSelect,
}: {
  images: Pick<Attachment, 'id' | 'url' | 'name'>[]
  current: number
  onSelect: (index: number) => void
}) {
  return (
    <ul aria-label="Choose an image" className="flex flex-wrap gap-2">
      {images.map((image, i) => (
        <li key={image.id}>
          <button
            type="button"
            aria-label={`Show ${image.name}`}
            aria-current={i === current ? 'true' : undefined}
            onClick={() => onSelect(i)}
            className={`focus-visible:ring-ring/50 rounded-md border-2 outline-none focus-visible:ring-3 ${
              i === current ? 'border-primary' : 'border-transparent opacity-70 hover:opacity-100'
            }`}
          >
            <img src={image.url} alt="" loading="lazy" className="h-12 w-auto rounded" />
          </button>
        </li>
      ))}
    </ul>
  )
}
