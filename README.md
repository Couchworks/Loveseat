# Sofa Lite

A lighter TypeScript rewrite of Sofa, the software factory: a labelled GitHub issue becomes a Work Item that moves through Phases, and each Phase runs Claude Code or Codex in a fresh container. Sofa Lite collapses Sofa's services into one manager process (Hono + SQLite) that also serves the web app, deployed with `docker compose` behind Caddy.

This is milestone 4: the flow engine. Labelling an issue in a Project's repository creates a Work Item and starts its Flow: Triage, Spec, Plan, Implement, Review, Integrate, Showcase and Validate. Each Phase runs Claude Code in fresh containers, one per Agent (a Panel of planners, two reviewers, a lead), on the model its Agent's Level picks. Agents read the item through the manager's MCP server and end by calling `finish` or, in the Spec, `ask`. The Spec and the Plan wait for approval, and Validate waits for **Accept**, which squash-merges the pull request; all of it shows in the **Inbox**. A small Track skips the Spec and the Plan; Review findings loop back to Implement at most twice. The Report is one issue comment, edited as the Phases move.

Milestone 5 adds Showcase. A Cloudflare Worker (`apps/artifacts`) keeps Run attachments and serves each branch's preview from R2. In Showcase, an Agent with a headless Chromium (Playwright MCP) opens the preview, walks the acceptance criteria, uploads screenshots and finishes with a Validation guide: checks with steps, the expected result, a screenshot and pass, fail or not checked. The guide shows in the **Inbox** next to **Accept**, on the Work Item's **Validation** tab and in the Report. The preview is a CI deployment of the latest commit (the `deployment_status` webhook) or, failing that, a build the Agent uploads with `preview_upload`. Without the Worker configured, Showcase is skipped with a reason.

## Layout

```
apps/manager/     Hono API on Node: SQLite (Drizzle), GitHub OAuth sign-in, serves the built web app
apps/artifacts/   Cloudflare Worker + R2: Run attachments and branch previews (see its README)
apps/web/         React SPA: Vite, Tailwind 4, shadcn/ui, TanStack Router + Query (shell ported from Sofa)
packages/shared/  zod schemas and API types shared by both
worker/           Worker image (target `claude`) and its entrypoint; worker/stub/ plays back a recorded transcript
deploy/           Dockerfile, compose.yml, Caddyfile and VPS steps
scripts/          pnpm dev:webhooks (smee.io forwarding)
```

## Run in dev

Needs Node 24 and pnpm.

```sh
pnpm install
cp .env.example .env    # DEV_LOGIN=1 is on, so no GitHub App is needed
pnpm dev                # manager on :3000, web on http://localhost:5173
```

Open http://localhost:5173 and choose **Sign in as the dev user**. To try real GitHub sign-in locally, create a GitHub App (see `deploy/README.md`) with the callback `http://localhost:5173/auth/github/callback` and fill in the client id and secret.

To start Runs, build a worker image. The stub costs nothing and needs no sign-in:

```sh
pnpm worker:build:stub
WORKER_IMAGE=sofa-lite-worker-stub pnpm dev
```

`pnpm worker:build` builds the real `sofa-lite-worker-claude`. Add a Runner on the Runners page, then **New run** on the Runs page. Docker is reached through dockerode's defaults (`DOCKER_HOST` or the local socket).

To run it the way production does: `pnpm build && pnpm start`, then open http://localhost:3000.

Other commands: `pnpm typecheck`, `pnpm test`, `pnpm lint`, `pnpm format`.

## Test GitHub intake locally

1. Create a channel at https://smee.io/new.
2. Create a dev GitHub App as `deploy/README.md` describes, with these changes: the webhook URL is the smee channel, the callback is `http://localhost:5173/auth/github/callback`, and you install it on a throwaway repository.
3. In `.env`, set `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `GITHUB_APP_ID`, `GITHUB_APP_PRIVATE_KEY` (a path to the `.pem` works), `GITHUB_WEBHOOK_SECRET` and `SMEE_URL`. For a free run, also set `WORKER_IMAGE=sofa-lite-worker-stub` after `pnpm worker:build:stub`.
4. Run `pnpm dev` and, in a second terminal, `pnpm dev:webhooks`.
5. Add a Runner, then on **Projects** choose **New project**: pick the repository, a key such as `WEB`, the label `sofa` and the Runner.
6. Label an issue `sofa`. `WEB-1` shows on **Work Items** and its Triage starts on its own.

The Run's container reaches the manager at `http://host.docker.internal:3000/mcp` (`WORKER_MCP_URL`). The stub plays every Phase: its Triage picks the small Track unless `WORKER_ENV=SOFA_STUB_TRACK=full`, its reviewers raise one Finding each, its lead fixes them in the first loop and dismisses them after, and its Implement reports pull request `SOFA_STUB_PR` (default 1). With `SOFA_STUB_ASK=1` the Spec's lead asks a Question first; answer it on the issue or in the **Inbox** and the Spec runs again. Approve the gates and Accept in the **Inbox**.

To run Showcase locally, start the artifacts Worker with `pnpm dev:artifacts` and set the four `ARTIFACTS_*`/`PREVIEW_DOMAIN` values from `apps/artifacts/README.md`; previews then answer at `http://<branch slug>--<project>.localhost:8787`. The stub's Showcase uploads a screenshot and finishes with a two-check guide; with `WORKER_ENV=SOFA_STUB_PREVIEW=1` it also uploads a small site as the preview.

To try the Flow without GitHub at all, set `FAKE_GITHUB=octocat/Hello-World`: the manager uses an in-memory GitHub that logs comments and merges, every Project gets that public repository, and you send `issues.labeled` webhooks signed with `GITHUB_WEBHOOK_SECRET` yourself.

## Environment

| Variable                   | Default                                 | Meaning                                                                                      |
| -------------------------- | --------------------------------------- | -------------------------------------------------------------------------------------------- |
| `NODE_ENV`                 | `development`                           | `production` sets secure cookies, requires GitHub credentials, forbids `DEV_LOGIN`.          |
| `PORT`                     | `3000`                                  | Manager port.                                                                                |
| `DATABASE_PATH`            | `./data/sofa-lite.db`                   | SQLite file, relative to `apps/manager`. Opened in WAL mode; migrations run at startup.      |
| `PUBLIC_URL`               | `http://localhost:$PORT`                | Public origin of the app; the OAuth callback is `$PUBLIC_URL/auth/github/callback`.          |
| `GITHUB_CLIENT_ID`         |                                         | The GitHub App's OAuth client id.                                                            |
| `GITHUB_CLIENT_SECRET`     |                                         | The GitHub App's OAuth client secret.                                                        |
| `GITHUB_APP_ID`            |                                         | The GitHub App's id. With the private key, it turns on Projects and Run tokens.              |
| `GITHUB_APP_PRIVATE_KEY`   |                                         | The App's private key: the PEM (newlines may be `\n`) or a path to the `.pem`.               |
| `GITHUB_WEBHOOK_SECRET`    |                                         | Verifies `/webhooks/github`; the route is off without it.                                    |
| `SMEE_URL`                 |                                         | Dev only: the smee.io channel `pnpm dev:webhooks` forwards from.                             |
| `ALLOWED_GITHUB_LOGINS`    | empty                                   | Comma-separated GitHub logins that may sign in. Empty lets anyone in.                        |
| `DEV_LOGIN`                | off                                     | `1` adds `/auth/dev`, which signs in a fake dev user. Refused in production.                 |
| `WEB_DIST`                 | `apps/web/dist`                         | Built SPA to serve. Served whenever it exists; in dev Vite serves the SPA.                   |
| `WORKER_IMAGE`             | `sofa-lite-worker-claude`               | Image each Run starts.                                                                       |
| `GITHUB_TOKEN`             | empty                                   | Optional PAT for ad-hoc Runs; Work Item Runs get an installation token for their repo.       |
| `WORKER_MCP_URL`           | `http://host.docker.internal:$PORT/mcp` | Where worker containers reach the MCP server. Compose uses `http://manager:3000/mcp`.        |
| `WORKER_NETWORK`           | empty                                   | Docker network for worker containers; compose sets `sofa-lite`.                              |
| `SECRET_KEY`               | dev-only value                          | Encrypts Runner API keys (AES-256-GCM). Required in production.                              |
| `WORKER_ENV`               | empty                                   | Extra `KEY=VALUE,...` env for every worker container, e.g. `SOFA_STUB_DELAY=20`.             |
| `MODEL_EASY`               | `haiku`                                 | Model for Agents of Level easy (the Triager).                                                |
| `MODEL_MEDIUM`             | `sonnet`                                | Model for Agents of Level medium.                                                            |
| `MODEL_HARD`               | `opus`                                  | Model for Agents of Level hard (the lead, the builder).                                      |
| `ARTIFACTS_URL`            |                                         | The artifacts Worker's public origin. With the secret, it turns on attachments and Showcase. |
| `WORKER_ARTIFACTS_URL`     | `$ARTIFACTS_URL`                        | Where worker containers reach the Worker; in dev `http://host.docker.internal:8787`.         |
| `ARTIFACTS_SIGNING_SECRET` |                                         | Signs upload tokens; the Worker's secret of the same name.                                   |
| `PREVIEW_DOMAIN`           |                                         | Previews answer at `<branch slug>--<project>.$PREVIEW_DOMAIN`. Empty: only CI previews.      |
| `FAKE_GITHUB`              | off                                     | Dev only: `owner/name` swaps the GitHub App for an in-memory fake. Refused in production.    |
| `DOCKER_HOST`              | local socket                            | Read by dockerode to reach Docker.                                                           |
| `DOMAIN`                   |                                         | Deploy only: the hostname Caddy serves and gets a certificate for.                           |
