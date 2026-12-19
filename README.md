# Sofa Lite

A lighter TypeScript rewrite of Sofa, the software factory: a labelled GitHub issue becomes a Work Item that moves through Phases, and each Phase runs Claude Code or Codex in a fresh container. Sofa Lite collapses Sofa's services into one manager process (Hono + SQLite) that also serves the web app, deployed with `docker compose` behind Caddy.

This is milestone 1: the skeleton. It has GitHub sign-in, the web shell with placeholder pages, and the deployment files. Runs, webhooks, MCP, the flow engine and Cloudflare come in later milestones.

## Layout

```
apps/manager/     Hono API on Node: SQLite (Drizzle), GitHub OAuth sign-in, serves the built web app
apps/web/         React SPA: Vite, Tailwind 4, shadcn/ui, TanStack Router + Query (shell ported from Sofa)
packages/shared/  zod schemas and API types shared by both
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

To run it the way production does: `pnpm build && pnpm start`, then open http://localhost:3000.

Other commands: `pnpm typecheck`, `pnpm test`, `pnpm lint`, `pnpm format`.

## Environment

| Variable                | Default                  | Meaning                                                                                 |
| ----------------------- | ------------------------ | --------------------------------------------------------------------------------------- |
| `NODE_ENV`              | `development`            | `production` sets secure cookies, requires GitHub credentials, forbids `DEV_LOGIN`.     |
| `PORT`                  | `3000`                   | Manager port.                                                                           |
| `DATABASE_PATH`         | `./data/sofa-lite.db`    | SQLite file, relative to `apps/manager`. Opened in WAL mode; migrations run at startup. |
| `PUBLIC_URL`            | `http://localhost:$PORT` | Public origin of the app; the OAuth callback is `$PUBLIC_URL/auth/github/callback`.     |
| `GITHUB_CLIENT_ID`      |                          | The GitHub App's OAuth client id.                                                       |
| `GITHUB_CLIENT_SECRET`  |                          | The GitHub App's OAuth client secret.                                                   |
| `ALLOWED_GITHUB_LOGINS` | empty                    | Comma-separated GitHub logins that may sign in. Empty lets anyone in.                   |
| `DEV_LOGIN`             | off                      | `1` adds `/auth/dev`, which signs in a fake dev user. Refused in production.            |
| `WEB_DIST`              | `apps/web/dist`          | Built SPA to serve. Served whenever it exists; in dev Vite serves the SPA.              |
| `DOMAIN`                |                          | Deploy only: the hostname Caddy serves and gets a certificate for.                      |
