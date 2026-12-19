import { isRunActive, type Attachment, type Run } from '@sofa-lite/shared'
import { AttachmentList } from '@/components/AttachmentList'
import { Markdown } from '@/components/Markdown'
import { useRunStream } from '@/lib/useRunStream'
import { RunFacts } from './RunFacts'
import { TranscriptView } from './transcript/TranscriptView'

export function RunView({ run, attachments }: { run: Run; attachments: Attachment[] }) {
  const { events, streaming } = useRunStream(run.id)
  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1fr_17rem]">
      <div className="flex min-w-0 flex-col gap-6">
        {run.error && (
          <p role="alert" className="bg-destructive/10 text-destructive rounded-lg p-3 text-sm">
            {run.error}
          </p>
        )}
        {attachments.length > 0 && (
          <section aria-labelledby="run-attachments" className="flex flex-col gap-2">
            <h2 id="run-attachments" className="font-medium">
              Attachments
            </h2>
            <AttachmentList attachments={attachments} />
          </section>
        )}
        <section aria-labelledby="run-prompt" className="flex flex-col gap-2">
          <h2 id="run-prompt" className="font-medium">
            Prompt
          </h2>
          <div className="bg-muted/50 rounded-lg border p-3">
            <Markdown>{run.prompt}</Markdown>
          </div>
        </section>
        <section aria-labelledby="run-transcript" className="flex flex-col gap-3">
          <h2 id="run-transcript" className="font-medium">
            Transcript
          </h2>
          <TranscriptView events={events} live={streaming && isRunActive(run.status)} />
        </section>
      </div>
      <aside className="lg:sticky lg:top-16 lg:self-start">
        <RunFacts run={run} />
      </aside>
    </div>
  )
}
