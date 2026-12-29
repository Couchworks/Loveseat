import type { WorkItemResponse } from '@loveseat/shared'
import { GitMerge, GitPullRequest } from 'lucide-react'
import { EmptyState } from '@/components/EmptyState'
import { Badge } from '@/components/ui/Badge'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card'
import { ContributionView } from '../ContributionView'
import { leadContributions } from '../phaseView'

export function PullRequestTab({ data }: { data: WorkItemResponse }) {
  const pull = data.workItem.pullRequest
  const skill = data.workItem.kind === 'skill'
  const builds = leadContributions(data, 'implement')
  if (!pull) return <NoPullRequest skill={skill} built={builds.length > 0} />
  const integrate = data.phaseRuns.filter((phaseRun) => phaseRun.phase === 'integrate').at(-1)
  return (
    <div className="flex flex-col gap-4">
      <Card size="sm">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            {pull.merged ? <GitMerge className="size-4" /> : <GitPullRequest className="size-4" />}
            <a className="underline-offset-4 hover:underline" href={pull.url}>
              {data.workItem.repo}#{pull.number}
            </a>
            <Badge variant={pull.merged ? 'secondary' : 'outline'}>{pull.merged ? 'merged' : 'open'}</Badge>
          </CardTitle>
          <CardDescription>
            From loveseat/{data.workItem.key}. Accepting the Work Item squash-merges it.
            {integrate?.status === 'skipped' && ` ${integrate.skippedReason}`}
          </CardDescription>
        </CardHeader>
      </Card>
      <h2 className="font-medium">What the {skill ? 'Skill Runner' : 'Builder'} did</h2>
      {builds.map(({ phaseRun, contribution }, position) => (
        <div key={contribution.id} className="flex flex-col gap-1">
          <p className="text-muted-foreground text-xs">
            Implement, attempt {phaseRun.attempt}
            {phaseRun.loop > 0 && `, Review loop ${phaseRun.loop}`}
          </p>
          <ContributionView contribution={contribution} open={position === 0} />
        </div>
      ))}
    </div>
  )
}

function NoPullRequest({ skill, built }: { skill: boolean; built: boolean }) {
  if (!skill) return <EmptyState title="No pull request yet">The Builder opens one in the Implement Phase.</EmptyState>
  if (!built)
    return (
      <EmptyState title="No pull request yet">
        The Skill Runner opens one if the skill changes the repository.
      </EmptyState>
    )
  return (
    <EmptyState title="No pull request">
      The skill changed nothing in the repository. What it produced is in the Skill Runner&apos;s Contribution, in the
      Overview.
    </EmptyState>
  )
}
