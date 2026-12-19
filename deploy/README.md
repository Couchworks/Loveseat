# Deploying Sofa Lite to a VPS

One host runs two containers: the manager (API + web app + SQLite) and Caddy, which terminates TLS. The manager also gets the host's Docker socket, which later milestones use to start Runs.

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
```

Leave `DEV_LOGIN` empty: the manager refuses to start with it in production. Compose sets `NODE_ENV=production` and `PUBLIC_URL=https://$DOMAIN` itself, and the image sets `DATABASE_PATH=/data/sofa-lite.db`.

## 3. Start

```sh
docker compose -f deploy/compose.yml up -d --build
docker compose -f deploy/compose.yml logs -f manager
curl https://sofa.example.com/healthz
```

Caddy gets the certificate on its first request. The SQLite database lives in the `sofa-data` volume. Back it up with `docker compose -f deploy/compose.yml cp manager:/data ./backup`, which copies the WAL files alongside the database.

## Update

```sh
git pull && docker compose -f deploy/compose.yml up -d --build
```

Migrations apply when the manager starts.
