import { useState } from 'react'
import { Problem } from '@/components/Problem'
import { Textarea } from '@/components/Textarea'
import { Button } from '@/components/ui/Button'
import { useDecision, useDeciding } from '@/lib/useDecision'

export function SendBackForm({ workItemKey, hint }: { workItemKey: string; hint: string }) {
  const [note, setNote] = useState('')
  const sendingBack = useDecision('POST /api/work-items/:key/send-back', workItemKey)
  const deciding = useDeciding(workItemKey)
  const id = `send-back-${workItemKey}`
  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(event) => {
        event.preventDefault()
        sendingBack.mutate({ note })
      }}
    >
      <label htmlFor={id} className="text-sm font-medium">
        Or send it back
      </label>
      <Textarea
        id={id}
        disabled={deciding}
        placeholder={hint}
        value={note}
        onChange={(event) => setNote(event.target.value)}
      />
      <Problem error={sendingBack.error} />
      <Button type="submit" variant="outline" className="self-start" disabled={deciding || !note.trim()}>
        Send back
      </Button>
    </form>
  )
}
