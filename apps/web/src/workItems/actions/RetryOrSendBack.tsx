import { sendsBackToImplement, type WorkItem } from '@loveseat/shared'
import { RetryButton } from './RetryButton'
import { SendBackForm } from './SendBackForm'

export function RetryOrSendBack({ item }: { item: WorkItem }) {
  if (!sendsBackToImplement(item.phase)) return <RetryButton item={item} />
  return (
    <div className="flex flex-col gap-4">
      <RetryButton item={item} />
      <SendBackForm
        workItemKey={item.key}
        hint={
          item.kind === 'skill'
            ? 'What should the Skill Runner fix? The skill runs again with your note, then through the Phases again.'
            : 'What should the Builder fix? The work goes back to Implement with your note, then through the Phases again.'
        }
      />
    </div>
  )
}
