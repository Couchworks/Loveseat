import type { ValidationGuide } from '@sofa-lite/shared'
import { CircleCheck, CircleDashed, CircleX } from 'lucide-react'
import { Screenshot } from '@/components/Screenshot'
import { checkResultLooks } from '@/lib/flowWords'
import { PreviewLink } from './PreviewLink'

const resultIcons = { pass: CircleCheck, fail: CircleX, not_checked: CircleDashed }

export function ValidationGuideView({ guide }: { guide: ValidationGuide }) {
  return (
    <div role="group" aria-label="Validation guide" className="flex flex-col gap-4">
      <p className="text-sm">
        {guide.preview ? (
          <>
            Shown in the Preview at <PreviewLink url={guide.preview} />
          </>
        ) : (
          <span className="text-muted-foreground">No Preview was seen: the checks come from the code alone.</span>
        )}
      </p>
      <ol aria-label="Checks" className="flex flex-col gap-4">
        {guide.checks.map((check, at) => {
          const looks = checkResultLooks[check.result]
          const Icon = resultIcons[check.result]
          const name = `Check ${at + 1}: ${check.title}`
          return (
            <li key={at} aria-label={`Check ${at + 1}`} className="flex flex-col gap-2 rounded-lg border p-3">
              <p className="flex flex-wrap items-center gap-2">
                <span className="text-muted-foreground text-xs">Check {at + 1}</span>
                <span className={`inline-flex items-center gap-1 text-xs font-medium ${looks.className}`}>
                  <Icon aria-hidden className="size-3.5" />
                  {looks.label}
                </span>
              </p>
              <p className="text-sm font-medium">{check.title}</p>
              <ol className="text-muted-foreground list-decimal pl-5 text-sm">
                {check.steps.map((step, place) => (
                  <li key={place}>{step}</li>
                ))}
              </ol>
              <p className="text-sm">
                <span className="text-muted-foreground">Expected: </span>
                {check.expected}
              </p>
              {check.note && <p className="text-muted-foreground border-l-2 pl-3 text-sm">{check.note}</p>}
              {check.screenshot ? (
                <Screenshot url={check.screenshot} name={name} />
              ) : (
                <p className="text-muted-foreground text-xs">No screenshot.</p>
              )}
            </li>
          )
        })}
      </ol>
    </div>
  )
}
