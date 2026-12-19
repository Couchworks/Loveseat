import type { WorkItemResponse } from '@sofa-lite/shared'
import { Link } from '@tanstack/react-router'

export const workItemTabs = ['overview', 'spec', 'plan', 'findings', 'pull-request', 'validation', 'questions'] as const
export type WorkItemTab = (typeof workItemTabs)[number]

export function WorkItemTabs({ data, current }: { data: WorkItemResponse; current: WorkItemTab }) {
  const tabs: { tab: WorkItemTab; label: string; count?: number }[] = [
    { tab: 'overview', label: 'Overview' },
    { tab: 'spec', label: 'Spec' },
    { tab: 'plan', label: 'Plan' },
    { tab: 'findings', label: 'Findings', count: data.findings.length },
    { tab: 'pull-request', label: 'Pull request' },
    { tab: 'validation', label: 'Validation' },
    { tab: 'questions', label: 'Questions', count: data.questions.length },
  ]
  return (
    <nav aria-label="Sections" className="-mx-4 overflow-x-auto border-b px-4 md:mx-0 md:px-0">
      <ul className="flex gap-1">
        {tabs.map(({ tab, label, count }) => (
          <li key={tab}>
            <Link
              to="/work-items/$workItemKey"
              params={{ workItemKey: data.workItem.key }}
              search={tab === 'overview' ? {} : { tab }}
              aria-current={tab === current ? 'page' : undefined}
              className={`-mb-px flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-2 text-sm whitespace-nowrap ${tab === current ? 'border-foreground font-medium' : 'text-muted-foreground hover:text-foreground border-transparent'}`}
            >
              {label}
              {count !== undefined && <span className="bg-muted rounded-full px-1.5 text-xs">{count}</span>}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
