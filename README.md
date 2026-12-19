# Sofa Lite

A lighter TypeScript rewrite of Sofa, the software factory: a labelled GitHub issue becomes a Work Item that moves through Phases, and each Phase runs Claude Code or Codex in a fresh container. Sofa Lite collapses Sofa's services into one manager process (Hono + SQLite) that also serves the web app, deployed with `docker compose` behind Caddy.

This is milestone 3: GitHub intake. Labelling an issue in a Project's repository creates a Work Item. **Run** on it starts Claude Code in a fresh container, which reads the item through the manager's MCP server and ends by calling `finish` or `ask`. Questions and the Work Item's Report appear as issue comments, and an answer, on the issue or in the Inbox, starts the next Run. The flow engine and its Phases (milestone 4) and Cloudflare come later.

## Layout

```
apps/manager/     Hono API on Node: SQLite (Drizzle), GitHub OAuth sign-in, serves the built web app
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
6. Label an issue `sofa`. `WEB-1` shows on **Work Items**; open it and choose **Run**.

The Run's container reaches the manager at `http://host.docker.internal:3000/mcp` (`WORKER_MCP_URL`). With the stub, the Run reads the item and finishes it, so the item becomes Done and the issue gets its Report. With `WORKER_ENV=SOFA_STUB_ASK=1`, the stub asks a Question instead. Answer it on the issue or in the **Inbox**, and the next Run starts.

## Environment

| Variable                 | Default                                 | Meaning                                                                                 |
| ------------------------ | --------------------------------------- | --------------------------------------------------------------------------------------- |
| `NODE_ENV`               | `development`                           | `production` sets secure cookies, requires GitHub credentials, forbids `DEV_LOGIN`.     |
| `PORT`                   | `3000`                                  | Manager port.                                                                           |
| `DATABASE_PATH`          | `./data/sofa-lite.db`                   | SQLite file, relative to `apps/manager`. Opened in WAL mode; migrations run at startup. |
| `PUBLIC_URL`             | `http://localhost:$PORT`                | Public origin of the app; the OAuth callback is `$PUBLIC_URL/auth/github/callback`.     |
| `GITHUB_CLIENT_ID`       |                                         | The GitHub App's OAuth client id.                                                       |
| `GITHUB_CLIENT_SECRET`   |                                         | The GitHub App's OAuth client secret.                                                   |
| `GITHUB_APP_ID`          |                                         | The GitHub App's id. With the private key, it turns on Projects and Run tokens.         |
| `GITHUB_APP_PRIVATE_KEY` |                                         | The App's private key: the PEM (newlines may be `\n`) or a path to the `.pem`.          |
| `GITHUB_WEBHOOK_SECRET`  |                                         | Verifies `/webhooks/github`; the route is off without it.                               |
| `SMEE_URL`               |                                         | Dev only: the smee.io channel `pnpm dev:webhooks` forwards from.                        |
| `ALLOWED_GITHUB_LOGINS`  | empty                                   | Comma-separated GitHub logins that may sign in. Empty lets anyone in.                   |
| `DEV_LOGIN`              | off                                     | `1` adds `/auth/dev`, which signs in a fake dev user. Refused in production.            |
| `WEB_DIST`               | `apps/web/dist`                         | Built SPA to serve. Served whenever it exists; in dev Vite serves the SPA.              |
| `WORKER_IMAGE`           | `sofa-lite-worker-claude`               | Image each Run starts.                                                                  |
| `GITHUB_TOKEN`           | empty                                   | Optional PAT for ad-hoc Runs; Work Item Runs get an installation token for their repo.  |
| `WORKER_MCP_URL`         | `http://host.docker.internal:$PORT/mcp` | Where worker containers reach the MCP server. Compose uses `http://manager:3000/mcp`.   |
| `WORKER_NETWORK`         | empty                                   | Docker network for worker containers; compose sets `sofa-lite`.                         |
| `SECRET_KEY`             | dev-only value                          | Encrypts Runner API keys (AES-256-GCM). Required in production.                         |
| `WORKER_ENV`             | empty                                   | Extra `KEY=VALUE,...` env for every worker container, e.g. `SOFA_STUB_DELAY=20`.        |
| `DOCKER_HOST`            | local socket                            | Read by dockerode to reach Docker.                                                      |
| `DOMAIN`                 |                                         | Deploy only: the hostname Caddy serves and gets a certificate for.                      |
