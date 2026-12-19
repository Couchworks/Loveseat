import { useQuery } from '@tanstack/react-query'
import { EmptyState } from '@/components/EmptyState'
import { Loading } from '@/components/Loading'
import { Problem } from '@/components/Problem'
import { QuestionCard } from '@/inbox/QuestionCard'
import { questionsQuery } from '@/lib/workItemQueries'
import { Page } from '@/shell/Page'

export function InboxPage() {
  const questions = useQuery(questionsQuery)
  return (
    <Page title="Inbox">
      {questions.isPending && <Loading />}
      <Problem error={questions.error} />
      {questions.data?.questions.length === 0 && (
        <EmptyState title="Nothing waits on you">Questions from agents land here.</EmptyState>
      )}
      <ul aria-label="Questions" className="flex flex-col gap-4">
        {questions.data?.questions.map((question) => (
          <li key={question.id}>
            <QuestionCard question={question} />
          </li>
        ))}
      </ul>
    </Page>
  )
}
