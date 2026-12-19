import type { Runner } from '@sofa-lite/shared'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { RefreshCw } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { api } from '@/lib/api'
import { momentOf } from '@/lib/format'
import { runnersQuery } from '@/lib/runnerQueries'

const week = 7 * 24 * 60 * 60 * 1000

const labels = { signed_in: 'Signed in', signed_out: 'Signed out', unknown: 'Unknown' } as const

export function SignInState({ runner }: { runner: Runner }) {
  const queryClient = useQueryClient()
  const checking = useMutation({
    mutationFn: () => api('POST /api/runners/:id/check', { params: { id: runner.id } }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: runnersQuery.queryKey }),
    onError: (error) => window.alert(error.message),
  })
  if (runner.authKind !== 'subscription') return <span className="text-muted-foreground">—</span>
  const state = runner.signIn?.state ?? 'unknown'
  const expiresAt = runner.signIn?.expiresAt
  const expiresSoon = runner.signIn?.expiresAt
    ? Date.parse(runner.signIn.expiresAt) - Date.parse(runner.signIn.checkedAt) < week
    : false
  return (
    <div className="flex flex-col items-start gap-1">
      <div className="flex items-center gap-1">
        <Badge variant={state === 'signed_out' ? 'destructive' : state === 'signed_in' ? 'secondary' : 'outline'}>
          {runner.signIn ? labels[state] : 'Not checked'}
        </Badge>
        <Button
          variant="ghost"
          size="icon-xs"
          aria-label={`Check ${runner.name}'s sign-in`}
          disabled={checking.isPending}
          onClick={() => checking.mutate()}
        >
          <RefreshCw className={checking.isPending ? 'animate-spin' : ''} />
        </Button>
      </div>
      {expiresAt && (
        <span className={`text-xs ${expiresSoon ? 'text-destructive font-medium' : 'text-muted-foreground'}`}>
          {expiresSoon ? 'Expires soon: ' : 'Expires '}
          {momentOf(expiresAt)}
        </span>
      )}
      {runner.signIn && (
        <span className="text-muted-foreground text-xs">Checked {momentOf(runner.signIn.checkedAt)}</span>
      )}
    </div>
  )
}
