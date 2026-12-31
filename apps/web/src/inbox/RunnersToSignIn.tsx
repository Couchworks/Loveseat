import type { Runner } from '@loveseat/shared'
import { Link } from '@tanstack/react-router'
import { Command } from '@/components/Command'

export function RunnersToSignIn({ runners }: { runners: Runner[] }) {
  return (
    <section
      aria-label="Runners to sign in"
      className="border-destructive/40 bg-destructive/5 flex flex-col gap-3 rounded-lg border p-4"
    >
      {runners.map((runner) => (
        <div key={runner.id} className="flex flex-col gap-1.5">
          <p className="text-sm">
            <span className="font-medium">Runner {runner.name} is signed out</span>, so Work Items that use it stop.
            Sign it in on the Docker host, then Retry them.{' '}
            <Link to="/runners" className="underline underline-offset-4">
              Runners
            </Link>
          </p>
          {runner.signInCommand && <Command command={runner.signInCommand} copyLabel="Copy the sign-in command" />}
        </div>
      ))}
    </section>
  )
}
