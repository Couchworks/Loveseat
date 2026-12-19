import type { WorkItem } from '@sofa-lite/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Dropdown } from '@/components/Dropdown'
import { Field } from '@/components/Field'
import { Problem } from '@/components/Problem'
import { Button } from '@/components/ui/Button'
import { api } from '@/lib/api'
import { models } from '@/lib/models'
import { runnersQuery } from '@/lib/runnerQueries'

export function StartRunForm({
  item,
  defaultRunnerId,
  onStarted,
}: {
  item: WorkItem
  defaultRunnerId: number | null
  onStarted: () => void
}) {
  const queryClient = useQueryClient()
  const runners = useQuery(runnersQuery).data?.runners ?? []
  const [runnerId, setRunnerId] = useState('')
  const [model, setModel] = useState('sonnet')
  const chosenRunner = runnerId || String(defaultRunnerId ?? runners[0]?.id ?? '')

  const starting = useMutation({
    mutationFn: () =>
      api('POST /api/work-items/:key/runs', {
        params: { key: item.key },
        body: { runnerId: Number(chosenRunner), model },
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['work-items'] })
      await queryClient.invalidateQueries({ queryKey: ['runs'] })
      onStarted()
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
      <Field id="work-item-runner" label="Runner">
        <Dropdown
          options={runners.map((runner) => ({
            value: String(runner.id),
            label: runner.id === defaultRunnerId ? `${runner.name} (the Project's default)` : runner.name,
          }))}
          value={chosenRunner}
          onValueChange={setRunnerId}
        />
      </Field>
      <Field id="work-item-model" label="Model">
        <Dropdown options={models} value={model} onValueChange={setModel} />
      </Field>
      <Problem error={starting.error} />
      <Button type="submit" disabled={starting.isPending} className="self-end">
        Start Run
      </Button>
    </form>
  )
}
