import { projectPreviews, type Project, type ProjectPreviews } from '@loveseat/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { CheckboxField } from '@/components/CheckboxField'
import { Dropdown } from '@/components/Dropdown'
import { Field } from '@/components/Field'
import { Problem } from '@/components/Problem'
import { Button } from '@/components/ui/Button'
import { api } from '@/lib/api'
import { projectPreviewsNames } from '@/lib/flowWords'
import { projectsQuery } from '@/lib/projectQueries'
import { runnersQuery } from '@/lib/runnerQueries'
import { vendorNames } from '@/lib/vendors'
import { PhaseRunnersFields } from './PhaseRunnersFields'
import { PrivateFilesHint } from './PrivateFilesHint'

const noRunner = 'none'

export function EditProjectForm({ project, onSaved }: { project: Project; onSaved: () => void }) {
  const queryClient = useQueryClient()
  const runners = useQuery(runnersQuery).data?.runners ?? []
  const [name, setName] = useState(project.name)
  const [label, setLabel] = useState(project.label)
  const [runnerId, setRunnerId] = useState(String(project.defaultRunnerId ?? noRunner))
  const [previews, setPreviews] = useState(project.previews)
  const [phaseRunners, setPhaseRunners] = useState(project.phaseRunners)
  const [privateFiles, setPrivateFiles] = useState(project.privateFiles)
  const volume = project.files?.volume

  const saving = useMutation({
    mutationFn: () =>
      api('PATCH /api/projects/:key', {
        params: { key: project.key },
        body: {
          name,
          label,
          defaultRunnerId: runnerId === noRunner ? null : Number(runnerId),
          phaseRunners,
          previews,
          // Sent only when changed: switching on asks Docker for the volume, which needn't hold up other edits.
          privateFiles: privateFiles === project.privateFiles ? undefined : privateFiles,
        },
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
            ...runners.map((runner) => ({
              value: String(runner.id),
              label: `${runner.name} · ${vendorNames[runner.vendor]}`,
            })),
            { value: noRunner, label: 'None: pick one for each Run' },
          ]}
          value={runnerId}
          onValueChange={setRunnerId}
        />
      </Field>
      <PhaseRunnersFields runners={runners} value={phaseRunners} onChange={setPhaseRunners} />
      <Field
        id="edit-project-previews"
        label="Previews"
        hint={<p className="text-muted-foreground text-xs">Where the Showcaser sees the change running.</p>}
      >
        <Dropdown
          options={projectPreviews.map((value) => ({ value, label: projectPreviewsNames[value] }))}
          value={previews}
          onValueChange={(value) => setPreviews(value as ProjectPreviews)}
        />
      </Field>
      <CheckboxField
        id="edit-project-private-files"
        label="Private files"
        checked={privateFiles}
        onCheckedChange={setPrivateFiles}
        hint={
          <>
            <PrivateFilesHint />
            {volume && project.privateFiles && !privateFiles && (
              <p className="text-foreground">
                The volume <code>{volume}</code> and its files stay on the host; turn this on again to use them, or
                delete the Project to remove them.
              </p>
            )}
            {volume && !project.privateFiles && privateFiles && (
              <p className="text-foreground">
                Runs get the files in <code>{volume}</code> again.
              </p>
            )}
          </>
        }
      />
      <Problem error={saving.error} />
      <Button type="submit" disabled={saving.isPending} className="self-end">
        Save
      </Button>
    </form>
  )
}
