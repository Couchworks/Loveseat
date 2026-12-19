import type { TranscriptEntry } from '@sofa-lite/shared'
import { Collapsible } from './Collapsible'

type Init = Extract<TranscriptEntry, { kind: 'init' }>

export function InitEntry({ init }: { init: Init }) {
  return (
    <Collapsible
      summary={
        <span className="text-muted-foreground">
          Claude Code{init.version && ` ${init.version}`} started on <span className="font-mono">{init.model}</span>
          {init.cwd && (
            <>
              {' '}
              in <span className="font-mono">{init.cwd}</span>
            </>
          )}
        </span>
      }
    >
      <p className="text-muted-foreground text-xs">Tools: {init.tools.join(', ') || 'none'}</p>
    </Collapsible>
  )
}
