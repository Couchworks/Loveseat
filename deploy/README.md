# Deploying Sofa Lite to a VPS

One host runs two containers: the manager (API + web app + SQLite) and Caddy, which terminates TLS. The manager also gets the host's Docker socket, through which it starts one worker container per Run.

## 1. Create the GitHub App

One GitHub App does sign-in, webhooks and the token each Run pushes with. Create it by hand at **GitHub → Settings → Developer settings → GitHub Apps → New GitHub App** (or under an organisation's settings).

- **Homepage URL:** `https://<your domain>`
- **Callback URL:** `https://<your domain>/auth/github/callback`
- **Request user authorization (OAuth) during installation:** off.
- **Webhook:** active, URL `https://<your domain>/webhooks/github`, and a random **secret** (`openssl rand -hex 32`).

Repository permissions:

| Permission    | Access       | Used for                                                   |
| ------------- | ------------ | ---------------------------------------------------------- |
| Contents      | Read & write | cloning, and pushing `sofa/<KEY>` branches                 |
| Issues        | Read & write | labelled issues, posting Questions and Reports as comments |
| Pull requests | Read & write | the PRs a Run opens with `gh`                              |
| Deployments   | Read-only    | CI previews, through the Deployment status event           |
| Metadata      | Read-only    | required by GitHub                                         |

Subscribe to these events: **Issues**, **Issue comment** and **Deployment status**. A successful deployment of a `sofa/<KEY>` branch with an environment URL becomes that Work Item's CI preview, which Showcase prefers over a preview it uploads itself when it is for the latest commit. Installation events (`installation`, `installation_repositories`) come without subscribing.

On the App's page, then:

1. Note the **App ID** and the **Client ID**, and generate a **client secret**.
2. Generate a **private key**. GitHub downloads a `.pem` file.
3. **Install App** on the repositories Sofa Lite should work on. Sofa Lite lists them in the New project dialog.

## 2. Prepare the host

On a VPS with Docker and the compose plugin, point a DNS A/AAAA record for your domain at it and open ports 80 and 443. Then:

```sh
git clone <this repo> sofa-lite && cd sofa-lite
cp .env.example deploy/.env
```

Edit `deploy/.env`:

```sh
DOMAIN=sofa.example.com
GITHUB_CLIENT_ID=Iv1....
GITHUB_CLIENT_SECRET=...
GITHUB_APP_ID=123456
GITHUB_APP_PRIVATE_KEY=<the .pem on one line: awk 'NF {printf "%s\\n", $0}' key.pem>
GITHUB_WEBHOOK_SECRET=<the webhook secret>
ALLOWED_GITHUB_LOGINS=your-login,a-colleague
DEV_LOGIN=
SECRET_KEY=<openssl rand -base64 32>
DOCKER_GID=<stat -c %g /var/run/docker.sock>
GITHUB_TOKEN=<optional PAT, only for ad-hoc Runs from the Runs page>
```

Leave `DEV_LOGIN` empty: the manager refuses to start with it in production. Compose sets `NODE_ENV=production` and `PUBLIC_URL=https://$DOMAIN` itself, and the image sets `DATABASE_PATH=/data/sofa-lite.db`. Compose also puts the worker containers on its network, `sofa-lite` (`WORKER_NETWORK`), where they reach the MCP server at `http://manager:3000/mcp` (`WORKER_MCP_URL`).

`SECRET_KEY` encrypts Runner API keys in the database; keep it, since a new key makes the stored ones unreadable. `DOCKER_GID` lets the manager, which runs as `node`, use the Docker socket.

## 3. Build the worker image

Runs start containers from `sofa-lite-worker-claude` on the same host:

```sh
docker build -t sofa-lite-worker-claude --target claude worker
docker run --rm sofa-lite-worker-claude claude --version
```

Rebuild it to update Claude Code (bump `CLAUDE_CODE_VERSION` in `worker/Dockerfile`). For a dry run without model cost, build the stub, which plays back a recorded transcript, and set `WORKER_IMAGE=sofa-lite-worker-stub`:

```sh
docker build -t sofa-lite-worker-stub -f worker/stub/Dockerfile worker
```

## 4. Start

```sh
docker compose -f deploy/compose.yml up -d --build
docker compose -f deploy/compose.yml logs -f manager
curl https://sofa.example.com/healthz
```

Caddy gets the certificate on its first request. The SQLite database lives in the `sofa-data` volume. Back it up with `docker compose -f deploy/compose.yml cp manager:/data ./backup`, which copies the WAL files alongside the database.

## 5. Add a Runner and a Project

On the **Runners** page, add one of:

- **API key:** paste an Anthropic API key. It is stored encrypted and never shown again.
- **Subscription:** the Runner gets its own Docker volume with a random name, such as `sofa-lite-claude-3f9a1c2e`. Sign it in once by running the command the Runners page shows, on the host:

  ```sh
  docker run -it --rm -v sofa-lite-claude-<suffix>:/claude sofa-lite-worker-claude claude auth login
  ```

  Follow the link it prints and paste the code back. Every Run on that Runner mounts the volume at `/claude`. Deleting the Runner also removes its volume.

Then, on the **Projects** page, **New project**: pick a repository the App is installed on, a key such as `WEB`, the label (default `sofa`) and the default Runner. Labelling an issue there creates Work Item `WEB-1`; **Run** on its page starts the agent.

## 6. Artifacts and Showcase (optional)

Showcase needs the artifacts Worker on Cloudflare. Deploy it as `apps/artifacts/README.md` describes, then add `ARTIFACTS_URL`, `ARTIFACTS_SIGNING_SECRET` and `PREVIEW_DOMAIN` to `deploy/.env` and restart. Projects choose on their settings whether Showcase builds and uploads a preview, waits for a CI deployment, or has none.

## Update

```sh
git pull && docker compose -f deploy/compose.yml up -d --build
docker build -t sofa-lite-worker-claude --target claude worker
```

A Run that was running when the manager restarted is marked failed and its container removed; queued Runs start again.

Migrations apply when the manager starts.
