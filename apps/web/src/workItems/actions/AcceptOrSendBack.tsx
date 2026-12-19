import type { WorkItem } from '@sofa-lite/shared'
import { GitMerge } from 'lucide-react'
import { Problem } from '@/components/Problem'
import { Button } from '@/components/ui/Button'
import { useDecision } from '@/lib/useDecision'
import { SendBackForm } from './SendBackForm'

export function AcceptOrSendBack({ item }: { item: WorkItem }) {
  const accepting = useDecision('POST /api/work-items/:key/accept', item.key)
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Button className="self-start" disabled={accepting.isPending} onClick={() => accepting.mutate(undefined)}>
          <GitMerge data-icon="inline-start" />
          Accept and merge
          {item.pullRequest && ` #${item.pullRequest.number}`}
        </Button>
        <Problem error={accepting.error} />
      </div>
      <SendBackForm workItemKey={item.key} hint="What is wrong? The work goes back to Implement with your note." />
    </div>
  )
}
