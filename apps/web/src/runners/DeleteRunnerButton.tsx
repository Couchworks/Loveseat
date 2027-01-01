import type { Runner } from '@loveseat/shared'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { api } from '@/lib/api'
import { projectsQuery } from '@/lib/projectQueries'
import { runnersQuery } from '@/lib/runnerQueries'
import { inboxQuery } from '@/lib/workItemQueries'

const confirmationOf = (runner: Runner, isSiteDefault: boolean) =>
  [
    `Delete the Runner ${runner.name}? Projects that use it as their own move to the site default, and Phases pinned to it go back to the Project's default.`,
    isSiteDefault &&
      'It is the site default: Projects set to Site default will have no Runner until you choose another.',
  ]
    .filter(Boolean)
    .join(' ')

export function DeleteRunnerButton({ runner, isSiteDefault }: { runner: Runner; isSiteDefault: boolean }) {
  const queryClient = useQueryClient()
  const deleting = useMutation({
    mutationFn: () => api('DELETE /api/runners/:id', { params: { id: runner.id } }),
    onSuccess: () =>
      Promise.all(
        [runnersQuery, projectsQuery, inboxQuery].map(({ queryKey }) => queryClient.invalidateQueries({ queryKey })),
      ),
    onError: (error) => window.alert(error.message),
  })
  return (
    <Button
      variant="ghost"
      size="icon-sm"
      aria-label={`Delete ${runner.name}`}
      disabled={deleting.isPending}
      onClick={() => window.confirm(confirmationOf(runner, isSiteDefault)) && deleting.mutate()}
    >
      <Trash2 />
    </Button>
  )
}
