import type { WorkItem } from '@loveseat/shared'
import { Check, GitMerge, LoaderCircle } from 'lucide-react'
import { Problem } from '@/components/Problem'
import { Button } from '@/components/ui/Button'
import { useDecision, useDeciding } from '@/lib/useDecision'
import { SendBackForm } from './SendBackForm'

function sendBackHint(item: WorkItem) {
  if (item.kind !== 'skill') return 'What is wrong? The work goes back to Implement with your note.'
  if (item.pullRequest) return 'What should change? The skill runs again with your note, then through Review again.'
  return 'What should change? The skill runs again with your note.'
}

export function AcceptOrSendBack({ item }: { item: WorkItem }) {
  const accepting = useDecision('POST /api/work-items/:key/accept', item.key)
  const deciding = useDeciding(item.key)
  const pull = item.pullRequest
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
              {pull ? 'Merging…' : 'Accepting…'}
            </>
          ) : pull ? (
            <>
              <GitMerge data-icon="inline-start" />
              Accept and merge #{pull.number}
            </>
          ) : (
            <>
              <Check data-icon="inline-start" />
              Accept
            </>
          )}
        </Button>
        <Problem error={accepting.error} />
      </div>
      <SendBackForm workItemKey={item.key} hint={sendBackHint(item)} />
    </div>
  )
}
