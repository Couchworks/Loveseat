import { Link } from '@tanstack/react-router'

export type WorkItemTab = 'overview' | 'questions'

export function WorkItemTabs({
  workItemKey,
  current,
  questionCount,
}: {
  workItemKey: string
  current: WorkItemTab
  questionCount: number
}) {
  const tabs = [
    { tab: 'overview' as const, label: 'Overview', count: undefined },
    { tab: 'questions' as const, label: 'Questions', count: questionCount },
  ]
  return (
    <nav aria-label="Sections" className="-mx-4 overflow-x-auto border-b px-4 md:mx-0 md:px-0">
      <ul className="flex gap-1">
        {tabs.map(({ tab, label, count }) => (
          <li key={tab}>
            <Link
              to="/work-items/$workItemKey"
              params={{ workItemKey }}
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
