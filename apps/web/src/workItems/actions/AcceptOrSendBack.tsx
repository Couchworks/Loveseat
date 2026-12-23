import type { WorkItem } from '@loveseat/shared'
import { GitMerge, LoaderCircle } from 'lucide-react'
import { Problem } from '@/components/Problem'
import { Button } from '@/components/ui/Button'
import { useDecision, useDeciding } from '@/lib/useDecision'
import { SendBackForm } from './SendBackForm'

export function AcceptOrSendBack({ item }: { item: WorkItem }) {
  const accepting = useDecision('POST /api/work-items/:key/accept', item.key)
  const deciding = useDeciding(item.key)
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Button
          className="self-start"
          disabled={deciding}
          focusableWhenDisabled
          onClick={() => accepting.mutate(undefined)}
        >
          {accepting.isPending ? (
            <>
              <LoaderCircle data-icon="inline-start" className="animate-spin" />
              Merging…
            </>
          ) : (
            <>
              <GitMerge data-icon="inline-start" />
              Accept and merge
              {item.pullRequest && ` #${item.pullRequest.number}`}
            </>
          )}
        </Button>
        <Problem error={accepting.error} />
      </div>
      <SendBackForm workItemKey={item.key} hint="What is wrong? The work goes back to Implement with your note." />
    </div>
  )
}
