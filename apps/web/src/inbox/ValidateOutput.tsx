import type { WorkItemResponse } from '@sofa-lite/shared'
import { GitPullRequest } from 'lucide-react'
import { ContributionView } from '@/workItems/ContributionView'
import { latestGuide, leadContributions, showcaseSkipped } from '@/workItems/phaseView'
import { ValidationGuideView } from '@/workItems/ValidationGuideView'

/** The finished work: its Validation guide, its pull request, what the Builder says it did, and how Review settled. */
export function ValidateOutput({ data }: { data: WorkItemResponse }) {
  const pull = data.workItem.pullRequest
  const [build] = leadContributions(data, 'implement')
  const fixes = data.findings.filter((finding) => finding.decision === 'fix').length
  const shown = latestGuide(data)
  const skipped = showcaseSkipped(data)
  return (
    <div className="flex flex-col gap-3 text-sm">
      {shown && <ValidationGuideView guide={shown.guide} />}
      {!shown && skipped && <p className="text-muted-foreground">Showcase was skipped: {skipped}</p>}
      {pull && (
        <a className="inline-flex items-center gap-1.5 font-medium underline-offset-4 hover:underline" href={pull.url}>
          <GitPullRequest className="size-4" />
          {data.workItem.repo}#{pull.number}
        </a>
      )}
      <p className="text-muted-foreground">
        {data.findings.length} Findings raised over {data.workItem.reviewLoop + 1} Review loop
        {data.workItem.reviewLoop > 0 && 's'}, {fixes} sent back to fix.
      </p>
      {build && <ContributionView contribution={build.contribution} open={!shown} />}
    </div>
  )
}
