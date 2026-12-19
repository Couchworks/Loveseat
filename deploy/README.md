# Deploying Sofa Lite to a VPS

One host runs two containers: the manager (API + web app + SQLite) and Caddy, which terminates TLS. The manager also gets the host's Docker socket, through which it starts one worker container per Run.

## 1. Create the GitHub App

Create it by hand at **GitHub → Settings → Developer settings → GitHub Apps → New GitHub App** (or under an organisation's settings).

- **Homepage URL:** `https://<your domain>`
- **Callback URL:** `https://<your domain>/auth/github/callback`
- **Request user authorization (OAuth) during installation:** off. **Expire user authorization tokens:** either is fine; sign-in uses the token only once.
- **Webhook:** set it active with the URL `https://<your domain>/webhooks/github` and a random secret. Keep the secret, since milestone 3 will read it. Until then, deliveries fail harmlessly.

Repository permissions (milestone 1 needs none of these, but later milestones do):

| Permission    | Access       | Used for                                          |
| ------------- | ------------ | ------------------------------------------------- |
| Contents      | Read & write | cloning, and pushing `sofa/<KEY>` branches        |
| Issues        | Read & write | reading Work Items, posting Questions and Reports |
| Pull requests | Read & write | opening and merging PRs                           |
| Deployments   | Read-only    | `deployment_status` events for previews           |
| Metadata      | Read-only    | required by GitHub                                |

Subscribe to these events: **Issues**, **Issue comment**, **Pull request**, **Deployment status**.

Then generate a **client secret**, and copy it with the **Client ID**. Later milestones will also need a **private key** and the **App ID**; you can generate those now. Install the app on the repositories Sofa Lite should work on.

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
ALLOWED_GITHUB_LOGINS=your-login,a-colleague
DEV_LOGIN=
SECRET_KEY=<openssl rand -base64 32>
DOCKER_GID=<stat -c %g /var/run/docker.sock>
GITHUB_TOKEN=<optional PAT for private repos and pushing>
```

Leave `DEV_LOGIN` empty: the manager refuses to start with it in production. Compose sets `NODE_ENV=production` and `PUBLIC_URL=https://$DOMAIN` itself, and the image sets `DATABASE_PATH=/data/sofa-lite.db`.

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

## 5. Add a Runner

On the **Runners** page, add one of:

- **API key:** paste an Anthropic API key. It is stored encrypted and never shown again.
- **Subscription:** the Runner gets its own Docker volume, `sofa-lite-claude-<id>`. Sign it in once by running the command the Runners page shows, on the host:

  ```sh
  docker run -it --rm -v sofa-lite-claude-<id>:/claude sofa-lite-worker-claude claude auth login
  ```

  Follow the link it prints and paste the code back. Every Run on that Runner mounts the volume at `/claude`. Deleting the Runner leaves the volume; remove it with `docker volume rm sofa-lite-claude-<id>`.

## Update

```sh
git pull && docker compose -f deploy/compose.yml up -d --build
docker build -t sofa-lite-worker-claude --target claude worker
```

A Run that was running when the manager restarted is marked failed and its container removed; queued Runs start again.

Migrations apply when the manager starts.
