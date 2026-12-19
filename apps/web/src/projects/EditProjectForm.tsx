import type { Project } from '@sofa-lite/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Dropdown } from '@/components/Dropdown'
import { Field } from '@/components/Field'
import { Problem } from '@/components/Problem'
import { Button } from '@/components/ui/Button'
import { api } from '@/lib/api'
import { projectsQuery } from '@/lib/projectQueries'
import { runnersQuery } from '@/lib/runnerQueries'

const noRunner = 'none'

export function EditProjectForm({ project, onSaved }: { project: Project; onSaved: () => void }) {
  const queryClient = useQueryClient()
  const runners = useQuery(runnersQuery).data?.runners ?? []
  const [name, setName] = useState(project.name)
  const [label, setLabel] = useState(project.label)
  const [runnerId, setRunnerId] = useState(String(project.defaultRunnerId ?? noRunner))

  const saving = useMutation({
    mutationFn: () =>
      api('PATCH /api/projects/:key', {
        params: { key: project.key },
        body: { name, label, defaultRunnerId: runnerId === noRunner ? null : Number(runnerId) },
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: projectsQuery.queryKey })
      onSaved()
    },
  })

  const submit = (event: FormEvent) => {
    event.preventDefault()
    saving.mutate()
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <Field id="edit-project-name" label="Name" value={name} onChange={(e) => setName(e.target.value)} required />
      <Field
        id="edit-project-label"
        label="Label"
        value={label}
        onChange={(e) => setLabel(e.target.value)}
        hint={
          <p className="text-muted-foreground text-xs">Issues that get this label from now on become Work Items.</p>
        }
        required
      />
      <Field id="edit-project-runner" label="Default Runner">
        <Dropdown
          options={[
            ...runners.map((runner) => ({ value: String(runner.id), label: runner.name })),
            { value: noRunner, label: 'None: pick one for each Run' },
          ]}
          value={runnerId}
          onValueChange={setRunnerId}
        />
      </Field>
      <Problem error={saving.error} />
      <Button type="submit" disabled={saving.isPending} className="self-end">
        Save
      </Button>
    </form>
  )
}
