import { Webhooks } from '@octokit/webhooks'
import { Hono } from 'hono'
import type { Db } from '../db/index.ts'
import type { Intake } from '../intake/intake.ts'
import type { GitHubClient } from './client.ts'
import { createInOrder } from './inOrder.ts'
import { linkOf } from './issueLinks.ts'
import { changeRepos, deleteInstallation, knownArchived, knownPublic, saveInstallation } from './installations.ts'
import { writeAccess } from './writeAccess.ts'

const accountOf = (account: unknown) =>
  account && typeof account === 'object' && 'login' in account ? String(account.login) : ''

type IssuePayload = {
  repository: { full_name: string }
  issue: { number: number }
  installation?: { id: number }
  sender?: { login: string; type?: string } | null
}

const namesOf = (labels: ({ name: string } | null)[] | undefined) =>
  (labels ?? []).flatMap((label) => (label ? [{ name: label.name }] : []))

const ignored = (event: string, repo: string, number: number, login = 'someone') =>
  console.info(`GitHub: ignored ${event} on ${repo}#${number} from ${login}: no write access`)

export function webhookRoutes(secret: string, db: Db, intake: Intake, github: GitHubClient | null) {
  const webhooks = new Webhooks({ secret })
  const access = writeAccess(github)

  const mayMoveIssue = async (event: string, payload: IssuePayload) => {
    const repo = payload.repository.full_name
    if (await access.mayMoveIssue(payload.installation?.id, repo, payload.sender)) return true
    ignored(event, repo, payload.issue.number, payload.sender?.login)
    return false
  }

  // Each label event waits for its own access check, so without a queue a removal could overtake its addition.
  const inOrder = createInOrder()
  const issueOf = ({ repository, issue }: IssuePayload) => `${repository.full_name}#${issue.number}`

  webhooks.on('issues.labeled', ({ payload }) =>
    inOrder(issueOf(payload), async () => {
      const { issue, label, repository } = payload
      if (!label || !(await mayMoveIssue('issues.labeled', payload))) return
      await intake.issueLabeled(repository.full_name, label.name, { ...issue, labels: namesOf(issue.labels) })
    }),
  )
  // Only the label the event names: the payload's others may have been set by people without write access.
  webhooks.on('issues.unlabeled', ({ payload }) =>
    inOrder(issueOf(payload), async () => {
      const { issue, label, repository } = payload
      if (!label || !(await mayMoveIssue('issues.unlabeled', payload))) return
      intake.issueUnlabeled(repository.full_name, label.name, issue.number)
    }),
  )
  webhooks.on('issues.closed', async ({ payload }) => {
    const repo = payload.repository.full_name
    if (await mayMoveIssue('issues.closed', payload)) await intake.issueClosed(repo, payload.issue.number)
    // Whoever closed it, as the check only reads what GitHub says now.
    if (payload.installation) await intake.blockerClosed(payload.installation.id, repo, payload.issue.number)
  })
  webhooks.on('issues.reopened', async ({ payload }) => {
    if (!(await mayMoveIssue('issues.reopened', payload))) return
    await intake.issueReopened(payload.repository.full_name, {
      number: payload.issue.number,
      labels: namesOf(payload.issue.labels),
    })
  })
  // The same link also sends `blocking_*` for the blocking issue; the `blocked_by_*` side names the issue to check.
  webhooks.on(['issue_dependencies.blocked_by_added', 'issue_dependencies.blocked_by_removed'], ({ payload }) => {
    const { blocked_issue, blocking_issue } = payload
    if (!blocked_issue) return
    const blocked = linkOf(blocked_issue)
    const removed = payload.action === 'blocked_by_removed' && blocking_issue ? linkOf(blocking_issue) : undefined
    return inOrder(`${blocked.repo}#${blocked.number}`, () => intake.dependenciesChanged(blocked, removed))
  })
  webhooks.on('issues.edited', async ({ payload }) => {
    if (!(await mayMoveIssue('issues.edited', payload))) return
    // Only the fields this writer changed: the other may still hold a non-writer's edit that Loveseat ignored.
    const { issue, changes } = payload
    const changed = {
      ...(changes.title && { title: issue.title }),
      ...(changes.body && { body: issue.body ?? '' }),
    }
    if (Object.keys(changed).length === 0) return
    await intake.issueEdited(payload.repository.full_name, issue.number, changed)
  })
  webhooks.on('issue_comment.created', async ({ payload }) => {
    const { comment } = payload
    const repo = payload.repository.full_name
    if (!comment.user || comment.user.type === 'Bot' || comment.performed_via_github_app) return
    if (!(await access.canWrite(payload.installation?.id, repo, comment.user.login))) {
      return ignored('issue_comment.created', repo, payload.issue.number, comment.user.login)
    }
    await intake.issueCommented(repo, payload.issue.number, { body: comment.body, login: comment.user.login })
  })
  webhooks.on('deployment_status', ({ payload }) =>
    intake.deploymentStatus(payload.repository.full_name, {
      state: payload.deployment_status.state,
      environmentUrl: payload.deployment_status.environment_url ?? null,
      ref: payload.deployment.ref,
      sha: payload.deployment.sha,
    }),
  )
  webhooks.on(
    ['installation.created', 'installation.new_permissions_accepted', 'installation.unsuspend'],
    ({ payload }) => {
      const { id } = payload.installation
      const repos = (payload.repositories ?? []).map((repo) => repo.full_name).sort()
      saveInstallation(db, {
        id,
        account: accountOf(payload.installation.account),
        repos,
        archived: knownArchived(db, id, repos),
        public: knownPublic(db, id, repos),
      })
    },
  )
  webhooks.on(['installation.deleted', 'installation.suspend'], ({ payload }) =>
    deleteInstallation(db, payload.installation.id),
  )
  webhooks.on('installation_repositories', ({ payload }) =>
    changeRepos(
      db,
      payload.installation.id,
      accountOf(payload.installation.account),
      payload.repositories_added.map((repo) => repo.full_name),
      payload.repositories_removed.map((repo) => repo.full_name ?? ''),
    ),
  )

  const routes = new Hono()
  routes.post('/github', async (c) => {
    const body = await c.req.text()
    const signature = c.req.header('x-hub-signature-256') ?? ''
    if (!signature || !(await webhooks.verify(body, signature))) return c.json({ error: 'bad signature' }, 401)
    const name = c.req.header('x-github-event') ?? ''
    const id = c.req.header('x-github-delivery') ?? ''
    try {
      await webhooks.receive({ id, name, payload: JSON.parse(body) } as Parameters<typeof webhooks.receive>[0])
    } catch (error) {
      console.error(`Webhook ${name} ${id} failed:`, error)
      return c.json({ error: 'failed' }, 500)
    }
    return c.json({ ok: true })
  })
  return routes
}
