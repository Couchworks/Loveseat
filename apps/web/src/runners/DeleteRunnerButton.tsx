import type { Runner } from '@sofa-lite/shared'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { api } from '@/lib/api'
import { runnersQuery } from '@/lib/runnerQueries'

export function DeleteRunnerButton({ runner }: { runner: Runner }) {
  const queryClient = useQueryClient()
  const deleting = useMutation({
    mutationFn: () => api('DELETE /api/runners/:id', { params: { id: runner.id } }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: runnersQuery.queryKey }),
    onError: (error) => window.alert(error.message),
  })
  return (
    <Button
      variant="ghost"
      size="icon-sm"
      aria-label={`Delete ${runner.name}`}
      disabled={deleting.isPending}
      onClick={() => window.confirm(`Delete the Runner ${runner.name}?`) && deleting.mutate()}
    >
      <Trash2 />
    </Button>
  )
}
