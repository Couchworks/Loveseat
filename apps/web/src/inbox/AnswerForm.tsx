import type { Question } from '@sofa-lite/shared'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Problem } from '@/components/Problem'
import { Textarea } from '@/components/Textarea'
import { Button } from '@/components/ui/Button'
import { api } from '@/lib/api'

export function AnswerForm({ question }: { question: Question }) {
  const queryClient = useQueryClient()
  const [answer, setAnswer] = useState('')
  const answering = useMutation({
    mutationFn: () => api('POST /api/questions/:id/answer', { params: { id: question.id }, body: { answer } }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['questions'] })
      await queryClient.invalidateQueries({ queryKey: ['inbox'] })
      await queryClient.invalidateQueries({ queryKey: ['work-items'] })
      await queryClient.invalidateQueries({ queryKey: ['runs'] })
    },
  })

  const submit = (event: FormEvent) => {
    event.preventDefault()
    answering.mutate()
  }

  const id = `answer-${question.id}`
  return (
    <form onSubmit={submit} className="flex flex-col gap-2">
      <label htmlFor={id} className="sr-only">
        Your answer
      </label>
      <Textarea
        id={id}
        placeholder="Your answer. It is posted on the issue too, and the Phase goes on with it."
        value={answer}
        onChange={(e) => setAnswer(e.target.value)}
        required
      />
      <Problem error={answering.error} />
      <Button type="submit" disabled={answering.isPending || !answer.trim()} className="self-end">
        Answer
      </Button>
    </form>
  )
}
