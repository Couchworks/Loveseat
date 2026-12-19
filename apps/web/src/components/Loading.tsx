import { Skeleton } from '@/components/ui/Skeleton'

export function Loading({ lines = 3 }: { lines?: number }) {
  return (
    <div aria-busy className="flex flex-col gap-2">
      {Array.from({ length: lines }, (_, line) => (
        <Skeleton key={line} className="h-8 w-full" />
      ))}
    </div>
  )
}
