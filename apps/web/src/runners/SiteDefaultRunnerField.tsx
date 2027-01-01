import type { Runner } from '@loveseat/shared'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Dropdown } from '@/components/Dropdown'
import { Field } from '@/components/Field'
import { Problem } from '@/components/Problem'
import { api } from '@/lib/api'
import { runnersQuery } from '@/lib/runnerQueries'
import { runnerLabel } from '@/lib/vendors'
import { inboxQuery } from '@/lib/workItemQueries'

const none = 'none'
const hintId = 'site-default-runner-hint'

/** Saves on change, so what it shows is always what the manager holds. */
export function SiteDefaultRunnerField({ runners, value }: { runners: Runner[]; value: number | null }) {
  const queryClient = useQueryClient()
  const saving = useMutation({
    mutationFn: (runnerId: number | null) => api('PUT /api/runners/default', { body: { runnerId } }),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: runnersQuery.queryKey }),
        queryClient.invalidateQueries({ queryKey: inboxQuery.queryKey }),
      ]),
  })
  const hint =
    value === null
      ? "No site default is set, so Projects set to Site default can't start Runs until you choose one here or give them their own Runner."
      : 'Projects set to Site default run on this Runner. Changing it moves them all from their next Run; Runs already queued keep theirs.'

  return (
    <div className="flex max-w-sm flex-col gap-1.5">
      <Field
        id="site-default-runner"
        label="Site default Runner"
        hintId={hintId}
        hint={
          <p id={hintId} className="text-muted-foreground text-xs">
            {hint}
          </p>
        }
      >
        <Dropdown
          options={[
            ...runners.map((runner) => ({ value: String(runner.id), label: runnerLabel(runner) })),
            { value: none, label: 'None' },
          ]}
          value={value === null ? none : String(value)}
          onValueChange={(chosen) => saving.mutate(chosen === none ? null : Number(chosen))}
          disabled={saving.isPending}
        />
      </Field>
      <Problem error={saving.error} />
      {saving.isSuccess && (
        <p role="status" className="text-muted-foreground text-xs">
          Saved.
        </p>
      )}
    </div>
  )
}
