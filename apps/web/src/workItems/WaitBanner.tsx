import type { WorkItemResponse } from '@sofa-lite/shared'
import { WaitActions } from './WaitActions'

const waits = ['waiting_question', 'waiting_gate', 'waiting_validation', 'failed']

export function WaitBanner({ data }: { data: WorkItemResponse }) {
  const item = data.workItem
  if (!waits.includes(item.status)) return null
  return (
    <section
      aria-label="What it waits for"
      className="border-destructive/40 bg-destructive/5 flex flex-col gap-3 rounded-lg border p-4"
    >
      <p className="text-sm font-medium">{item.waitReason ?? 'It waits for a User.'}</p>
      <WaitActions data={data} />
    </section>
  )
}
