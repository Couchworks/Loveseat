import type { Question } from '@sofa-lite/shared'
import { Link } from '@tanstack/react-router'
import { MessageCircleQuestion } from 'lucide-react'
import { EmptyState } from '@/components/EmptyState'
import { momentOf } from '@/lib/format'

export function WaitingOnYou({ questions }: { questions: Question[] }) {
  if (questions.length === 0) return <EmptyState title="Nothing waits on you">No Question is open.</EmptyState>
  return (
    <ul className="divide-y rounded-lg border">
      {questions.map((question) => (
        <li key={question.id}>
          <Link to="/inbox" className="hover:bg-muted/50 flex items-start gap-3 p-3 text-sm">
            <MessageCircleQuestion className="text-destructive mt-0.5 size-4 shrink-0" />
            <span className="flex min-w-0 flex-col">
              <span className="truncate">
                <span className="font-mono text-xs font-medium">{question.workItemKey}</span> asks:{' '}
                {question.text.split('\n')[0]}
              </span>
              <span className="text-muted-foreground text-xs">
                {question.workItemTitle} · {momentOf(question.askedAt)}
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  )
}
