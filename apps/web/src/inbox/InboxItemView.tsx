import { phaseOf, type InboxItem } from '@loveseat/shared'
import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { ChevronLeft } from 'lucide-react'
import { Loading } from '@/components/Loading'
import { Markdown } from '@/components/Markdown'
import { momentOf } from '@/lib/format'
import { workItemQuery } from '@/lib/workItemQueries'
import { AcceptOrSendBack } from '@/workItems/actions/AcceptOrSendBack'
import { ApproveOrSendBack } from '@/workItems/actions/ApproveOrSendBack'
import { RetryOrSendBack } from '@/workItems/actions/RetryOrSendBack'
import { AnswerForm } from './AnswerForm'
import { GateOutput } from './GateOutput'
import { kindNames } from './grouping'
import { ValidateOutput } from './ValidateOutput'

export function InboxItemView({ item }: { item: InboxItem }) {
  const data = useQuery(workItemQuery(item.workItem.key)).data
  const { workItem } = item
  return (
    <section aria-label={workItem.title} className="mx-auto flex w-full max-w-3xl flex-col gap-4">
      <Link to="/inbox" className="text-muted-foreground flex items-center gap-1 text-sm md:hidden">
        <ChevronLeft aria-hidden className="size-4" /> The Inbox
      </Link>
      <div className="flex flex-col gap-1">
        <p className="text-muted-foreground text-xs">
          {kindNames[item.kind]} · {phaseOf(workItem.phase).name} · since {momentOf(item.since)}
        </p>
        <h2 className="font-heading text-lg font-medium">
          <Link
            to="/work-items/$workItemKey"
            params={{ workItemKey: workItem.key }}
            className="underline-offset-4 hover:underline"
          >
            <span className="font-mono">{workItem.key}</span> · {workItem.title}
          </Link>
        </h2>
        {item.kind !== 'question' && workItem.waitReason && <p className="text-sm">{workItem.waitReason}</p>}
      </div>
      {item.question && (
        <>
          <Markdown>{item.question.text}</Markdown>
          <AnswerForm question={item.question} />
        </>
      )}
      {item.kind !== 'question' && !data && <Loading lines={4} />}
      {item.kind === 'gate' && data && <GateOutput data={data} />}
      {item.kind === 'gate' && data?.workItem.status === 'waiting_gate' && (
        <div className="border-t pt-4">
          <ApproveOrSendBack item={data.workItem} />
        </div>
      )}
      {item.kind === 'validate' && data && <ValidateOutput data={data} />}
      {item.kind === 'validate' && data?.workItem.status === 'waiting_validation' && (
        <div className="border-t pt-4">
          <AcceptOrSendBack item={data.workItem} />
        </div>
      )}
      {item.kind === 'failed' && data?.workItem.status === 'failed' && <RetryOrSendBack item={data.workItem} />}
    </section>
  )
}
