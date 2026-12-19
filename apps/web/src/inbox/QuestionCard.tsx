import type { Question } from '@sofa-lite/shared'
import { Link } from '@tanstack/react-router'
import { Markdown } from '@/components/Markdown'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card'
import { momentOf } from '@/lib/format'
import { AnswerForm } from './AnswerForm'

export function QuestionCard({ question }: { question: Question }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <Link
            to="/work-items/$workItemKey"
            params={{ workItemKey: question.workItemKey }}
            search={{ tab: 'questions' }}
            className="underline-offset-4 hover:underline"
          >
            <span className="font-mono">{question.workItemKey}</span> · {question.workItemTitle}
          </Link>
        </CardTitle>
        <CardDescription>
          {question.runId ? `Run ${question.runId}` : 'A Run'} asked on {momentOf(question.askedAt)}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <Markdown>{question.text}</Markdown>
        <AnswerForm question={question} />
      </CardContent>
    </Card>
  )
}
