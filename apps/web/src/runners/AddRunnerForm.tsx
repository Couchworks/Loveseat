import { runsOneAtOnce, vendors, type RunnerAuthKind, type Vendor } from '@sofa-lite/shared'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Dropdown } from '@/components/Dropdown'
import { Field } from '@/components/Field'
import { Problem } from '@/components/Problem'
import { Button } from '@/components/ui/Button'
import { api } from '@/lib/api'
import { runnersQuery } from '@/lib/runnerQueries'
import { authLabels, vendorNames } from '@/lib/vendors'

export function AddRunnerForm({ onAdded }: { onAdded: () => void }) {
  const queryClient = useQueryClient()
  const [name, setName] = useState('')
  const [vendor, setVendor] = useState<Vendor>('claude')
  const [authKind, setAuthKind] = useState<RunnerAuthKind>('api_key')
  const [apiKey, setApiKey] = useState('')
  const [concurrency, setConcurrency] = useState('1')
  const oneAtOnce = runsOneAtOnce(vendor, authKind)
  const runsAtOnce = oneAtOnce ? 1 : Number(concurrency)
  const adding = useMutation({
    mutationFn: () =>
      api('POST /api/runners', {
        body:
          authKind === 'api_key'
            ? { name, vendor, authKind, apiKey, concurrency: runsAtOnce }
            : { name, vendor, authKind, concurrency: runsAtOnce },
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: runnersQuery.queryKey })
      onAdded()
    },
  })

  const submit = (event: FormEvent) => {
    event.preventDefault()
    adding.mutate()
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <Field id="runner-name" label="Name" value={name} onChange={(e) => setName(e.target.value)} required />
      <Field id="runner-vendor" label="Runs">
        <Dropdown
          options={vendors.map((value) => ({ value, label: vendorNames[value] }))}
          value={vendor}
          onValueChange={(value) => setVendor(value as Vendor)}
        />
      </Field>
      <Field id="runner-auth" label="Signs in with">
        <Dropdown
          options={(['api_key', 'subscription'] as const).map((value) => ({ value, label: authLabels[vendor][value] }))}
          value={authKind}
          onValueChange={(value) => setAuthKind(value as RunnerAuthKind)}
        />
      </Field>
      {authKind === 'api_key' ? (
        <Field
          id="runner-key"
          label={authLabels[vendor].api_key}
          type="password"
          autoComplete="off"
          value={apiKey}
          onChange={(e) => setApiKey(e.target.value)}
          hint={<p className="text-muted-foreground text-xs">Stored encrypted. It is never shown again.</p>}
          required
        />
      ) : (
        <p className="text-muted-foreground text-sm">
          Once it is added, its sign-in command shows in the table. Run it on the Docker host to sign the Runner in.
        </p>
      )}
      <Field
        id="runner-concurrency"
        label="Runs at once"
        type="number"
        min={1}
        max={20}
        value={oneAtOnce ? '1' : concurrency}
        onChange={(e) => setConcurrency(e.target.value)}
        disabled={oneAtOnce}
        hint={
          oneAtOnce && (
            <p className="text-muted-foreground text-xs">
              One: Codex renews a ChatGPT sign-in as it runs, and two Runs at once would sign each other out.
            </p>
          )
        }
        required
      />
      <Problem error={adding.error} />
      <Button type="submit" disabled={adding.isPending} className="self-end">
        Add Runner
      </Button>
    </form>
  )
}
