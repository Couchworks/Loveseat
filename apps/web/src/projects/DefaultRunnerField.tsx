import type { Runner } from '@loveseat/shared'
import { useQuery } from '@tanstack/react-query'
import { Dropdown } from '@/components/Dropdown'
import { Field } from '@/components/Field'
import { runnersQuery } from '@/lib/runnerQueries'
import { runnerLabel } from '@/lib/vendors'

// A select can't hold null, which is how a Project on the site default is stored.
const siteDefault = 'site'

function hintOf(value: number | null, site: Runner | undefined) {
  if (value === null && site)
    return 'Follows the site default: when it changes on Runners, this Project changes with it.'
  if (value === null) {
    return "No site default Runner is set, so this Project's Runs are refused until you choose one on Runners or pick a Runner here."
  }
  if (value === site?.id) {
    return `This Project keeps ${site.name} even if the site default changes. Choose Site default to follow it.`
  }
  return null
}

/** A Project's own Runner, or null to follow the site default Runner. */
export function DefaultRunnerField({
  id,
  value,
  onChange,
}: {
  id: string
  value: number | null
  onChange: (value: number | null) => void
}) {
  const data = useQuery(runnersQuery).data
  const runners = data?.runners ?? []
  const site = runners.find((runner) => runner.id === data?.defaultRunnerId)
  // Nothing about the site default is known until the Runners load, so don't claim none is set.
  const siteLabel = !data ? 'Site default' : `Site default (${site ? runnerLabel(site) : 'none set'})`
  const hint = data ? hintOf(value, site) : null
  const hintId = `${id}-hint`

  return (
    <Field
      id={id}
      label="Default Runner"
      hintId={hint ? hintId : undefined}
      hint={
        hint && (
          <p id={hintId} className="text-muted-foreground text-xs">
            {hint}
          </p>
        )
      }
    >
      <Dropdown
        options={[
          { value: siteDefault, label: siteLabel },
          ...runners.map((runner) => ({ value: String(runner.id), label: runnerLabel(runner) })),
        ]}
        value={value === null ? siteDefault : String(value)}
        onValueChange={(chosen) => onChange(chosen === siteDefault ? null : Number(chosen))}
      />
    </Field>
  )
}
