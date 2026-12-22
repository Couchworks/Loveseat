import { phaseOf, sendsBackToImplement, type WorkItem } from '@loveseat/shared'
import { RetryButton } from './RetryButton'
import { SendBackForm } from './SendBackForm'

export function RetryOrSendBack({ item }: { item: WorkItem }) {
  if (!sendsBackToImplement(item.phase)) return <RetryButton item={item} />
  return (
    <div className="flex flex-col gap-4">
      <RetryButton item={item} />
      <SendBackForm
        workItemKey={item.key}
        hint={`What should the Builder fix? The work goes back to Implement with your note, then on to the ${phaseOf(item.phase).name} again.`}
      />
    </div>
  )
}
