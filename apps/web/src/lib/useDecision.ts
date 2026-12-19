import type { ApiRoutes } from '@sofa-lite/shared'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from './api'

type DecisionRoute = Extract<keyof ApiRoutes, `POST /api/work-items/:key/${string}`>

/** A User's decision on a Work Item; everything that shows its Flow is read again after. */
export function useDecision<R extends DecisionRoute>(route: R, workItemKey: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body?: ApiRoutes[R]['body']) => api(route, { params: { key: workItemKey }, body }),
    onSuccess: async () => {
      await Promise.all(
        ['work-items', 'inbox', 'questions', 'runs'].map((key) => queryClient.invalidateQueries({ queryKey: [key] })),
      )
    },
  })
}
