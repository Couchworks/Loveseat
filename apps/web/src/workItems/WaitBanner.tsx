import type { WorkItemResponse } from '@loveseat/shared'
import { Markdown } from '@/components/Markdown'
import { WaitActions } from './WaitActions'

const waits = ['waiting_blocker', 'waiting_question', 'waiting_gate', 'waiting_validation', 'failed']

export function WaitBanner({ data }: { data: WorkItemResponse }) {
  const item = data.workItem
  if (!waits.includes(item.status)) return null
  // A blocked issue waits on GitHub, not on a User, so it isn't styled as needing action.
  const tone = item.status === 'waiting_blocker' ? 'bg-muted/40' : 'border-destructive/40 bg-destructive/5'
  return (
    <section aria-label="What it waits for" className={`${tone} flex flex-col gap-3 rounded-lg border p-4`}>
      <div className="font-medium">
        <Markdown>{item.waitReason ?? 'It waits for a User.'}</Markdown>
      </div>
      <WaitActions data={data} />
    </section>
  )
}
