import type { Run } from '@sofa-lite/shared'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Square } from 'lucide-react'
import { Problem } from '@/components/Problem'
import { Button } from '@/components/ui/Button'
import { api } from '@/lib/api'
import { runQuery } from '@/lib/runQueries'

export function CancelRunButton({ run }: { run: Run }) {
  const queryClient = useQueryClient()
  const cancelling = useMutation({
    mutationFn: () => api('POST /api/runs/:id/cancel', { params: { id: run.id } }),
    onSuccess: (data) => queryClient.setQueryData(runQuery(run.id).queryKey, data),
  })
  return (
    <>
      <Button variant="outline" disabled={cancelling.isPending} onClick={() => cancelling.mutate()}>
        <Square data-icon="inline-start" />
        Cancel
      </Button>
      <Problem error={cancelling.error} />
    </>
  )
}
