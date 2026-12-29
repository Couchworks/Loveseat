import type { QueryClient } from '@tanstack/react-query'
import { createRootRouteWithContext, createRoute, createRouter, redirect } from '@tanstack/react-router'
import { meQuery } from '@/lib/queries'
import { BoardPage } from '@/pages/BoardPage'
import { HomePage } from '@/pages/HomePage'
import { InboxPage } from '@/pages/InboxPage'
import { NotFoundPage } from '@/pages/NotFoundPage'
import { ProjectPage } from '@/pages/ProjectPage'
import { ProjectsPage } from '@/pages/ProjectsPage'
import { RunPage } from '@/pages/RunPage'
import { RunnersPage } from '@/pages/RunnersPage'
import { RunsPage } from '@/pages/RunsPage'
import { SignInPage } from '@/pages/SignInPage'
import { WorkItemPage } from '@/pages/WorkItemPage'
import { WorkItemsPage } from '@/pages/WorkItemsPage'
import { AppShell } from '@/shell/AppShell'
import { workItemTabs, type WorkItemTab } from '@/workItems/WorkItemTabs'
import { parseView } from '@/workItems/workItemView'
import { Root } from '@/shell/Root'

const rootRoute = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  component: Root,
  notFoundComponent: () => (
    <AppShell>
      <NotFoundPage />
    </AppShell>
  ),
})

const signInRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/sign-in',
  validateSearch: (search: Record<string, unknown>): { problem?: string } =>
    typeof search.problem === 'string' ? { problem: search.problem } : {},
  component: function SignInRoute() {
    const { problem } = signInRoute.useSearch()
    return <SignInPage problem={problem} />
  },
})

const shellRoute = createRoute({
  getParentRoute: () => rootRoute,
  id: 'shell',
  beforeLoad: async ({ context }) => {
    const me = await context.queryClient.ensureQueryData(meQuery)
    if (!me) throw redirect({ to: '/sign-in' })
  },
  component: AppShell,
})

const getParentRoute = () => shellRoute

const runRoute = createRoute({
  getParentRoute,
  path: '/runs/$runId',
  component: function RunRoute() {
    const { runId } = runRoute.useParams()
    return <RunPage runId={Number(runId)} />
  },
})

const projectRoute = createRoute({
  getParentRoute,
  path: '/projects/$projectKey',
  component: function ProjectRoute() {
    const { projectKey } = projectRoute.useParams()
    return <ProjectPage projectKey={projectKey} />
  },
})

const boardRoute = createRoute({
  getParentRoute,
  path: '/projects/$projectKey/board',
  component: function BoardRoute() {
    const { projectKey } = boardRoute.useParams()
    return <BoardPage projectKey={projectKey} />
  },
})

const workItemRoute = createRoute({
  getParentRoute,
  path: '/work-items/$workItemKey',
  validateSearch: (search: Record<string, unknown>): { tab?: WorkItemTab } =>
    workItemTabs.includes(search.tab as WorkItemTab) && search.tab !== 'overview'
      ? { tab: search.tab as WorkItemTab }
      : {},
  component: function WorkItemRoute() {
    const { workItemKey } = workItemRoute.useParams()
    const { tab } = workItemRoute.useSearch()
    return <WorkItemPage workItemKey={workItemKey} tab={tab ?? 'overview'} />
  },
})

const inboxRoute = createRoute({
  getParentRoute,
  path: '/inbox',
  validateSearch: (search: Record<string, unknown>): { item?: string } =>
    typeof search.item === 'string' ? { item: search.item } : {},
  component: function InboxRoute() {
    const { item } = inboxRoute.useSearch()
    return <InboxPage itemId={item} />
  },
})

const workItemsRoute = createRoute({
  getParentRoute,
  path: '/work-items',
  validateSearch: parseView,
  component: function WorkItemsRoute() {
    const view = workItemsRoute.useSearch()
    const navigate = workItemsRoute.useNavigate()
    return <WorkItemsPage view={view} onViewChange={(next) => navigate({ search: parseView(next), replace: true })} />
  },
})

const routeTree = rootRoute.addChildren([
  signInRoute,
  shellRoute.addChildren([
    createRoute({ getParentRoute, path: '/', component: HomePage }),
    inboxRoute,
    workItemsRoute,
    workItemRoute,
    createRoute({ getParentRoute, path: '/runs', component: RunsPage }),
    runRoute,
    createRoute({ getParentRoute, path: '/projects', component: ProjectsPage }),
    projectRoute,
    boardRoute,
    createRoute({ getParentRoute, path: '/runners', component: RunnersPage }),
  ]),
])

export function createAppRouter(queryClient: QueryClient) {
  return createRouter({ routeTree, context: { queryClient }, defaultPreload: 'intent', scrollRestoration: true })
}

declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof createAppRouter>
  }
}
