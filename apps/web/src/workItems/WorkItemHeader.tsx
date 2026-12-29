import { phaseOf, type WorkItem } from '@loveseat/shared'
import { Link } from '@tanstack/react-router'
import { GitPullRequest } from 'lucide-react'
import { GitHubMark } from '@/components/GitHubMark'
import { WorkItemStatusBadge } from './WorkItemStatusBadge'

export function WorkItemHeader({ item }: { item: WorkItem }) {
  return (
    <div className="-mt-4 flex flex-col gap-2">
      <p className="text-lg">{item.title}</p>
      <div className="text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
        <span className="text-foreground font-medium">{phaseOf(item.phase).name}</span>
        <WorkItemStatusBadge status={item.status} />
        {item.kind === 'skill' ? <span>Skill run</span> : item.track && <span>{item.track} Track</span>}
        <a className="inline-flex items-center gap-1 underline-offset-4 hover:underline" href={item.issueUrl}>
          <GitHubMark />
          {item.repo}#{item.issueNumber}
        </a>
        {item.pullRequest && (
          <a className="inline-flex items-center gap-1 underline-offset-4 hover:underline" href={item.pullRequest.url}>
            <GitPullRequest className="size-3.5" />
            Pull request #{item.pullRequest.number}
            {item.pullRequest.merged && ' (merged)'}
          </a>
        )}
        <Link
          to="/projects/$projectKey"
          params={{ projectKey: item.projectKey }}
          className="underline-offset-4 hover:underline"
        >
          Project {item.projectKey}
        </Link>
        <span className="font-mono text-xs">loveseat/{item.key}</span>
      </div>
    </div>
  )
}
