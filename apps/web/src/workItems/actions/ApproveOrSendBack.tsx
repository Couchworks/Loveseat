import { phaseOf, type WorkItem } from '@loveseat/shared'
import { Problem } from '@/components/Problem'
import { Button } from '@/components/ui/Button'
import { useDecision, useDeciding } from '@/lib/useDecision'
import { SendBackForm } from './SendBackForm'

export function ApproveOrSendBack({ item }: { item: WorkItem }) {
  const approving = useDecision('POST /api/work-items/:key/approve', item.key)
  const deciding = useDeciding(item.key)
  const phase = phaseOf(item.phase)
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Button className="self-start" disabled={deciding} onClick={() => approving.mutate(undefined)}>
          Approve the {phase.name}
        </Button>
        <Problem error={approving.error} />
      </div>
      <SendBackForm workItemKey={item.key} hint={`What should change? The ${phase.name} runs again with your note.`} />
    </div>
  )
}
