import type { WorkItemResponse } from '@loveseat/shared'
import { AnswerForm } from '@/inbox/AnswerForm'
import { Markdown } from '@/components/Markdown'
import { AcceptOrSendBack } from './actions/AcceptOrSendBack'
import { ApproveOrSendBack } from './actions/ApproveOrSendBack'
import { RetryOrSendBack } from './actions/RetryOrSendBack'

export function WaitActions({ data }: { data: WorkItemResponse }) {
  const item = data.workItem
  switch (item.status) {
    case 'waiting_gate':
      return <ApproveOrSendBack item={item} />
    case 'waiting_validation':
      return <AcceptOrSendBack item={item} />
    case 'failed':
      return <RetryOrSendBack item={item} />
    case 'waiting_question': {
      const open = data.questions.find((question) => !question.answer && !question.closedAt)
      return open ? (
        <div className="flex flex-col gap-3">
          <Markdown>{open.text}</Markdown>
          <AnswerForm question={open} />
        </div>
      ) : null
    }
    default:
      return null
  }
}
