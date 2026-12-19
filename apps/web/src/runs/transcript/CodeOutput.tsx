import { cn } from 'cn'

export function CodeOutput({ children, error = false }: { children: string; error?: boolean }) {
  return (
    <pre
      tabIndex={0}
      className={cn(
        'max-h-80 overflow-auto rounded-lg p-2 font-mono text-xs whitespace-pre-wrap',
        error ? 'bg-destructive/10 text-destructive' : 'bg-muted',
      )}
    >
      {children || '(no output)'}
    </pre>
  )
}
