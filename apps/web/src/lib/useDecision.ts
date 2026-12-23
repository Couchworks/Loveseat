import type { ApiRoutes } from '@loveseat/shared'
import { useIsMutating, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from './api'
import { workItemQuery } from './workItemQueries'

type DecisionRoute = Extract<keyof ApiRoutes, `POST /api/work-items/:key/${string}`>

const decisionKey = (workItemKey: string) => ['decision', workItemKey]

/** A User's decision on a Work Item: its answer shows at once, and everything else that shows its Flow is read again in the background. */
export function useDecision<R extends DecisionRoute>(route: R, workItemKey: string) {
  const queryClient = useQueryClient()
  // Neither callback may return a promise: the mutation would stay pending until it settled.
  return useMutation({
    mutationKey: decisionKey(workItemKey),
    mutationFn: (body?: ApiRoutes[R]['body']) => api(route, { params: { key: workItemKey }, body }),
    onSuccess: (data) => {
      queryClient.setQueryData(workItemQuery(workItemKey).queryKey, data)
    },
    onSettled: () => {
      for (const key of ['work-items', 'inbox', 'questions', 'runs'])
        void queryClient.invalidateQueries({ queryKey: [key] })
    },
  })
}

/** Whether any decision on the Work Item is in flight, so its other decisions wait for it. */
export const useDeciding = (workItemKey: string) => useIsMutating({ mutationKey: decisionKey(workItemKey) }) > 0
