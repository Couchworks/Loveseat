import type { QueryClient } from '@tanstack/react-query'
import { createRootRouteWithContext, createRoute, createRouter, redirect } from '@tanstack/react-router'
import { meQuery } from '@/lib/queries'
import { HomePage } from '@/pages/HomePage'
import { InboxPage } from '@/pages/InboxPage'
import { NotFoundPage } from '@/pages/NotFoundPage'
import { ProjectsPage } from '@/pages/ProjectsPage'
import { RunPage } from '@/pages/RunPage'
import { RunnersPage } from '@/pages/RunnersPage'
import { RunsPage } from '@/pages/RunsPage'
import { SignInPage } from '@/pages/SignInPage'
import { WorkItemsPage } from '@/pages/WorkItemsPage'
import { AppShell } from '@/shell/AppShell'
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

const routeTree = rootRoute.addChildren([
  signInRoute,
  shellRoute.addChildren([
    createRoute({ getParentRoute, path: '/', component: HomePage }),
    createRoute({ getParentRoute, path: '/inbox', component: InboxPage }),
    createRoute({ getParentRoute, path: '/work-items', component: WorkItemsPage }),
    createRoute({ getParentRoute, path: '/runs', component: RunsPage }),
    runRoute,
    createRoute({ getParentRoute, path: '/projects', component: ProjectsPage }),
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
