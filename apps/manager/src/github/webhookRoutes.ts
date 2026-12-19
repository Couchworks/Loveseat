import { Webhooks } from '@octokit/webhooks'
import { Hono } from 'hono'
import type { Db } from '../db/index.ts'
import type { Intake } from '../intake/intake.ts'
import { changeRepos, deleteInstallation, saveInstallation } from './installations.ts'

// Only people who can push to the repository answer a Question by replying on its issue.
const answering = new Set(['OWNER', 'MEMBER', 'COLLABORATOR'])

const accountOf = (account: unknown) =>
  account && typeof account === 'object' && 'login' in account ? String(account.login) : ''

export function webhookRoutes(secret: string, db: Db, intake: Intake) {
  const webhooks = new Webhooks({ secret })

  webhooks.on('issues.labeled', async ({ payload }) => {
    if (payload.label) await intake.issueLabeled(payload.repository.full_name, payload.label.name, payload.issue)
  })
  webhooks.on('issues.closed', ({ payload }) => intake.issueClosed(payload.repository.full_name, payload.issue.number))
  webhooks.on('issues.reopened', ({ payload }) =>
    intake.issueReopened(payload.repository.full_name, {
      number: payload.issue.number,
      labels: (payload.issue.labels ?? []).flatMap((label) => (label ? [{ name: label.name }] : [])),
    }),
  )
  webhooks.on('issues.edited', ({ payload }) => intake.issueEdited(payload.repository.full_name, payload.issue))
  webhooks.on('issue_comment.created', async ({ payload }) => {
    const { comment } = payload
    if (comment.user?.type === 'Bot' || comment.performed_via_github_app) return
    if (!answering.has(comment.author_association)) return
    await intake.issueCommented(payload.repository.full_name, payload.issue.number, {
      body: comment.body,
      login: comment.user?.login ?? 'someone',
    })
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
    ({ payload }) =>
      saveInstallation(db, {
        id: payload.installation.id,
        account: accountOf(payload.installation.account),
        repos: (payload.repositories ?? []).map((repo) => repo.full_name).sort(),
      }),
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
