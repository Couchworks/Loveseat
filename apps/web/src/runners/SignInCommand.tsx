import { CopyButton } from '@/components/CopyButton'

export function SignInCommand({ command }: { command: string }) {
  return (
    <div className="bg-muted flex items-center gap-1 rounded-lg py-1 pr-1 pl-2.5">
      <code className="min-w-0 flex-1 truncate font-mono text-xs" title={command}>
        {command}
      </code>
      <CopyButton text={command} label="Copy the sign-in command" />
    </div>
  )
}
