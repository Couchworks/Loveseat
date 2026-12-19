import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/Dialog'

const heights = { small: 'max-h-32', large: 'max-h-64' }

/** A screenshot that opens large on click. */
export function Screenshot({ url, name, size = 'large' }: { url: string; name: string; size?: keyof typeof heights }) {
  return (
    <Dialog>
      <DialogTrigger
        aria-label={`Open ${name} large`}
        className="focus-visible:ring-ring/50 self-start rounded-lg outline-none focus-visible:ring-3"
      >
        <img
          src={url}
          alt=""
          loading="lazy"
          className={`${heights[size]} max-w-full cursor-zoom-in rounded-lg border object-contain object-left`}
        />
      </DialogTrigger>
      <DialogContent className="max-h-[95svh] w-[min(95vw,1312px)] overflow-auto sm:max-w-none">
        <DialogTitle>{name}</DialogTitle>
        <img src={url} alt={name} className="max-w-full rounded-lg border" />
      </DialogContent>
    </Dialog>
  )
}
