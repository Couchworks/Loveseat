import type { WorkItemResponse } from '@sofa-lite/shared'
import { EmptyState } from '@/components/EmptyState'
import { ContributionView } from '../ContributionView'
import { latestGuide, showcaseSkipped } from '../phaseView'
import { PreviewLink } from '../PreviewLink'
import { ValidationGuideView } from '../ValidationGuideView'

export function ValidationTab({ data }: { data: WorkItemResponse }) {
  const found = latestGuide(data)
  const skipped = showcaseSkipped(data)
  const preview = data.workItem.preview
  if (!found) {
    return (
      <div className="flex flex-col gap-4">
        {preview && (
          <p className="text-sm">
            Preview: <PreviewLink url={preview.url} />
          </p>
        )}
        <EmptyState title="No Validation guide yet">
          {skipped ? `Showcase was skipped: ${skipped}` : 'The Showcaser writes one in the Showcase Phase.'}
        </EmptyState>
      </div>
    )
  }
  return (
    <div className="flex flex-col gap-4">
      <ContributionView contribution={found.contribution} />
      <ValidationGuideView guide={found.guide} />
    </div>
  )
}
