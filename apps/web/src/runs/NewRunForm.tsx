import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { useState, type FormEvent } from 'react'
import { Dropdown } from '@/components/Dropdown'
import { Field } from '@/components/Field'
import { Problem } from '@/components/Problem'
import { Textarea } from '@/components/Textarea'
import { Button } from '@/components/ui/Button'
import { api } from '@/lib/api'
import { runnersQuery } from '@/lib/runnerQueries'
import { runsQuery } from '@/lib/runQueries'

const models = [
  { value: 'sonnet', label: 'Sonnet' },
  { value: 'opus', label: 'Opus' },
  { value: 'haiku', label: 'Haiku' },
]

export function NewRunForm() {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const runners = useQuery(runnersQuery).data?.runners ?? []
  const [runnerId, setRunnerId] = useState('')
  const [repo, setRepo] = useState('')
  const [branch, setBranch] = useState('')
  const [model, setModel] = useState('sonnet')
  const [prompt, setPrompt] = useState('')
  const chosenRunner = runnerId || String(runners[0]?.id ?? '')

  const starting = useMutation({
    mutationFn: () => api('POST /api/runs', { body: { runnerId: Number(chosenRunner), repo, branch, model, prompt } }),
    onSuccess: async ({ run }) => {
      await queryClient.invalidateQueries({ queryKey: runsQuery.queryKey })
      await navigate({ to: '/runs/$runId', params: { runId: String(run.id) } })
    },
  })

  const submit = (event: FormEvent) => {
    event.preventDefault()
    starting.mutate()
  }

  if (runners.length === 0) {
    return <p className="text-muted-foreground text-sm">Add a Runner first: Runs need its credentials.</p>
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <Field id="run-runner" label="Runner">
        <Dropdown
          options={runners.map((runner) => ({ value: String(runner.id), label: runner.name }))}
          value={chosenRunner}
          onValueChange={setRunnerId}
        />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          id="run-repo"
          label="Repository"
          placeholder="owner/name"
          value={repo}
          onChange={(e) => setRepo(e.target.value)}
          required
        />
        <Field
          id="run-branch"
          label="Branch"
          placeholder="the default branch"
          value={branch}
          onChange={(e) => setBranch(e.target.value)}
        />
      </div>
      <Field id="run-model" label="Model">
        <Dropdown options={models} value={model} onValueChange={setModel} />
      </Field>
      <Field id="run-prompt" label="Prompt">
        <Textarea value={prompt} onChange={(e) => setPrompt(e.target.value)} required />
      </Field>
      <Problem error={starting.error} />
      <Button type="submit" disabled={starting.isPending} className="self-end">
        Start Run
      </Button>
    </form>
  )
}
