import type { WorkItem } from '@sofa-lite/shared'
import { Link } from '@tanstack/react-router'
import { GitHubMark } from '@/components/GitHubMark'
import { WorkItemStateBadge } from './WorkItemStateBadge'

export function WorkItemHeader({ item }: { item: WorkItem }) {
  return (
    <div className="-mt-4 flex flex-col gap-2">
      <p className="text-lg">{item.title}</p>
      <div className="text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
        <WorkItemStateBadge state={item.state} />
        <a className="inline-flex items-center gap-1 underline-offset-4 hover:underline" href={item.issueUrl}>
          <GitHubMark />
          {item.repo}#{item.issueNumber}
        </a>
        <Link
          to="/projects/$projectKey"
          params={{ projectKey: item.projectKey }}
          className="underline-offset-4 hover:underline"
        >
          Project {item.projectKey}
        </Link>
        <span className="font-mono text-xs">sofa/{item.key}</span>
      </div>
    </div>
  )
}
