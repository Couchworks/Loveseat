import { defaultFlow, type PhaseRunners, type Runner } from '@sofa-lite/shared'
import { Dropdown } from '@/components/Dropdown'
import { Label } from '@/components/ui/Label'
import { vendorNames } from '@/lib/vendors'

const byDefault = 'default'
const pinnable = defaultFlow.filter((phase) => phase.key !== 'validate')

type PinnableKey = keyof PhaseRunners

/** Picks a Runner for each Phase that should not run on the Project's default Runner. */
export function PhaseRunnersFields({
  runners,
  value,
  onChange,
}: {
  runners: Runner[]
  value: PhaseRunners
  onChange: (value: PhaseRunners) => void
}) {
  const options = [
    { value: byDefault, label: 'The default Runner' },
    ...runners.map((runner) => ({ value: String(runner.id), label: `${runner.name} · ${vendorNames[runner.vendor]}` })),
  ]
  const pin = (key: PinnableKey, chosen: string) => {
    const { [key]: _dropped, ...rest } = value
    onChange(chosen === byDefault ? rest : { ...rest, [key]: Number(chosen) })
  }
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="text-sm font-medium">Runners per Phase</legend>
      <p className="text-muted-foreground -mt-1 text-xs">
        A Phase can run on another Runner, such as Review on Codex while Claude Code builds.
      </p>
      <div className="grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-1.5">
        {pinnable.map((phase) => {
          const key = phase.key as PinnableKey
          const id = `phase-runner-${key}`
          return (
            <div key={key} className="contents">
              <Label htmlFor={id} className="text-muted-foreground font-normal">
                {phase.name}
              </Label>
              <Dropdown
                id={id}
                options={options}
                value={value[key] !== undefined ? String(value[key]) : byDefault}
                onValueChange={(chosen) => pin(key, chosen)}
              />
            </div>
          )
        })}
      </div>
    </fieldset>
  )
}
