import type { Project } from '@loveseat/shared'
import { EmptyState } from '@/components/EmptyState'

export function NoWorkItemsYet({ project }: { project?: Project }) {
  return (
    <EmptyState title="No Work Items yet">
      Label an issue in {project?.repo ?? 'the repository'} with “{project?.label ?? 'loveseat'}” to create one.
    </EmptyState>
  )
}
