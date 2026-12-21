import { partsText, type PlannedPart } from '@loveseat/shared'
import { Markdown } from '@/components/Markdown'

export function PlanParts({ parts }: { parts: PlannedPart[] }) {
  return (
    <div className="flex flex-col gap-2 rounded-lg border px-3 py-2">
      <h3 className="text-sm font-medium">Implement in {parts.length} Parts</h3>
      <p className="text-muted-foreground text-sm">
        Approving the Plan approves this split. One Builder builds each Part, side by side where no Part waits for
        another. Then an Integrator merges them all into one pull request.
      </p>
      <ol aria-label="Parts" className="flex flex-col gap-2">
        {parts.map((part) => (
          <li key={part.number} className="flex flex-col gap-0.5">
            <p className="text-sm">
              <span className="font-medium">
                {part.number}. {part.title}
              </span>
              {part.dependsOn.length > 0 && (
                <span className="text-muted-foreground"> · after {partsText(part.dependsOn)}</span>
              )}
            </p>
            <Markdown>{part.scope}</Markdown>
          </li>
        ))}
      </ol>
    </div>
  )
}
