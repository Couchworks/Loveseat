import { isKnownPublic, projectPreviews, type Project, type ProjectPreviews } from '@loveseat/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { CheckboxField } from '@/components/CheckboxField'
import { Dropdown } from '@/components/Dropdown'
import { Field } from '@/components/Field'
import { Problem } from '@/components/Problem'
import { Button } from '@/components/ui/Button'
import { api } from '@/lib/api'
import { privateAttachmentsHint, projectPreviewsNames } from '@/lib/flowWords'
import { githubQuery, projectsQuery } from '@/lib/projectQueries'
import { runnersQuery } from '@/lib/runnerQueries'
import { vendorNames } from '@/lib/vendors'
import { PhaseRunnersFields } from './PhaseRunnersFields'
import { PreviewsHint } from './PreviewsHint'
import { PrivateFilesHint } from './PrivateFilesHint'

const noRunner = 'none'
const previewsHintId = 'edit-project-previews-hint'

export function EditProjectForm({ project, onSaved }: { project: Project; onSaved: () => void }) {
  const queryClient = useQueryClient()
  const runners = useQuery(runnersQuery).data?.runners ?? []
  const [name, setName] = useState(project.name)
  const [label, setLabel] = useState(project.label)
  const [runnerId, setRunnerId] = useState(String(project.defaultRunnerId ?? noRunner))
  const [previews, setPreviews] = useState(project.previews)
  const [phaseRunners, setPhaseRunners] = useState(project.phaseRunners)
  const [privateAttachments, setPrivateAttachments] = useState(project.privateAttachments)
  const installation = useQuery(githubQuery).data?.installations.find((each) => each.id === project.installationId)
  const knownPublic = installation ? isKnownPublic(installation, project.repo) : false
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
          privateAttachments,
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
        hintId={previewsHintId}
        hint={
          <PreviewsHint
            id={previewsHintId}
            previews={previews}
            privateAttachments={privateAttachments}
            knownPublic={knownPublic}
          />
        }
      >
        <Dropdown
          options={projectPreviews.map((value) => ({ value, label: projectPreviewsNames[value] }))}
          value={previews}
          onValueChange={(value) => setPreviews(value as ProjectPreviews)}
        />
      </Field>
      <CheckboxField
        id="edit-project-private-attachments"
        label="Private attachments"
        checked={privateAttachments}
        onCheckedChange={setPrivateAttachments}
        hint={
          <>
            <p>{privateAttachmentsHint}</p>
            <p>
              This applies to files uploaded from now on: files uploaded earlier stay public or private, as they were
              uploaded.
            </p>
          </>
        }
      />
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
