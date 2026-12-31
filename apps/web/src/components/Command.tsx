import { CopyButton } from '@/components/CopyButton'

// `wrap` is for commands whose end matters, where truncating would hide it.
export function Command({ command, copyLabel, wrap = false }: { command: string; copyLabel: string; wrap?: boolean }) {
  return (
    <div className="bg-muted flex items-center gap-1 rounded-lg py-1 pr-1 pl-2.5">
      <code
        className={`min-w-0 flex-1 font-mono text-xs ${wrap ? 'break-all whitespace-pre-wrap' : 'truncate'}`}
        title={wrap ? undefined : command}
      >
        {command}
      </code>
      <CopyButton text={command} label={copyLabel} />
    </div>
  )
}
