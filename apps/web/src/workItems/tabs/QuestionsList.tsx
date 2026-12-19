import type { Question } from '@sofa-lite/shared'
import { Link } from '@tanstack/react-router'
import { EmptyState } from '@/components/EmptyState'
import { Markdown } from '@/components/Markdown'
import { Badge } from '@/components/ui/Badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card'
import { momentOf } from '@/lib/format'

export function QuestionsList({ questions }: { questions: Question[] }) {
  if (questions.length === 0) {
    return (
      <EmptyState title="No Questions">
        When a Run can&apos;t go on without an answer, its Question shows here.
      </EmptyState>
    )
  }
  return (
    <Card>
      <CardHeader>
        <CardTitle>Questions</CardTitle>
        <CardDescription>What its Runs asked, and the answers they got.</CardDescription>
      </CardHeader>
      <CardContent>
        <ul aria-label="Questions" className="flex flex-col gap-5">
          {questions.map((question) => (
            <li key={question.id} className="flex flex-col gap-1.5 text-sm">
              <span className="text-muted-foreground text-xs">
                {question.runId ? (
                  <Link
                    to="/runs/$runId"
                    params={{ runId: String(question.runId) }}
                    className="underline-offset-4 hover:underline"
                  >
                    Run {question.runId}
                  </Link>
                ) : (
                  'A Run'
                )}{' '}
                asked on {momentOf(question.askedAt)}
              </span>
              <Markdown>{question.text}</Markdown>
              {question.answer ? (
                <div className="border-l-2 pl-3">
                  <Markdown>{question.answer}</Markdown>
                  <span className="text-muted-foreground block text-xs">
                    answered by {question.answeredBy}
                    {question.answeredAt && ` on ${momentOf(question.answeredAt)}`}
                  </span>
                </div>
              ) : question.closedAt ? (
                <Badge variant="outline">Closed with its issue, unanswered</Badge>
              ) : (
                <Badge variant="destructive">Not answered yet</Badge>
              )}
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  )
}
