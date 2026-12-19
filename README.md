# Sofa Lite

A lighter TypeScript rewrite of Sofa, the software factory: a labelled GitHub issue becomes a Work Item that moves through Phases, and each Phase runs Claude Code or Codex in a fresh container. Sofa Lite collapses Sofa's services into one manager process (Hono + SQLite) that also serves the web app, deployed with `docker compose` behind Caddy.

This is milestone 2: one Run end to end. From the web app you add a Runner (an Anthropic API key or a signed-in subscription volume) and start a Run: Claude Code clones a GitHub repo in a fresh container, works on a prompt, and its transcript streams live to the Run page. Webhooks, MCP, Work Items, the flow engine and Cloudflare come in later milestones.

## Layout

```
apps/manager/     Hono API on Node: SQLite (Drizzle), GitHub OAuth sign-in, serves the built web app
apps/web/         React SPA: Vite, Tailwind 4, shadcn/ui, TanStack Router + Query (shell ported from Sofa)
packages/shared/  zod schemas and API types shared by both
worker/           Worker image (target `claude`) and its entrypoint; worker/stub/ plays back a recorded transcript
deploy/           Dockerfile, compose.yml, Caddyfile and VPS steps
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

## Environment

| Variable                | Default                   | Meaning                                                                                 |
| ----------------------- | ------------------------- | --------------------------------------------------------------------------------------- |
| `NODE_ENV`              | `development`             | `production` sets secure cookies, requires GitHub credentials, forbids `DEV_LOGIN`.     |
| `PORT`                  | `3000`                    | Manager port.                                                                           |
| `DATABASE_PATH`         | `./data/sofa-lite.db`     | SQLite file, relative to `apps/manager`. Opened in WAL mode; migrations run at startup. |
| `PUBLIC_URL`            | `http://localhost:$PORT`  | Public origin of the app; the OAuth callback is `$PUBLIC_URL/auth/github/callback`.     |
| `GITHUB_CLIENT_ID`      |                           | The GitHub App's OAuth client id.                                                       |
| `GITHUB_CLIENT_SECRET`  |                           | The GitHub App's OAuth client secret.                                                   |
| `ALLOWED_GITHUB_LOGINS` | empty                     | Comma-separated GitHub logins that may sign in. Empty lets anyone in.                   |
| `DEV_LOGIN`             | off                       | `1` adds `/auth/dev`, which signs in a fake dev user. Refused in production.            |
| `WEB_DIST`              | `apps/web/dist`           | Built SPA to serve. Served whenever it exists; in dev Vite serves the SPA.              |
| `WORKER_IMAGE`          | `sofa-lite-worker-claude` | Image each Run starts.                                                                  |
| `GITHUB_TOKEN`          | empty                     | Optional PAT that Runs clone and push with; scrubbed from transcripts.                  |
| `SECRET_KEY`            | dev-only value            | Encrypts Runner API keys (AES-256-GCM). Required in production.                         |
| `WORKER_ENV`            | empty                     | Extra `KEY=VALUE,...` env for every worker container, e.g. `SOFA_STUB_DELAY=20`.        |
| `DOCKER_HOST`           | local socket              | Read by dockerode to reach Docker.                                                      |
| `DOMAIN`                |                           | Deploy only: the hostname Caddy serves and gets a certificate for.                      |
