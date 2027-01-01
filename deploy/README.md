# Deploying Loveseat to a VPS

One host runs the manager (API + web app + SQLite) in a container, published on `127.0.0.1:3000`. [Pangolin](https://github.com/fosrl/pangolin) terminates TLS and proxies `https://<your domain>` to it. The manager also gets the host's Docker socket, through which it starts one worker container per Run.

## 1. Create the GitHub App

One GitHub App does sign-in, webhooks and the token each Run pushes with. Create it by hand at **GitHub → Settings → Developer settings → GitHub Apps → New GitHub App** (or under an organisation's settings).

- **Homepage URL:** `https://<your domain>`
- **Callback URL:** `https://<your domain>/auth/github/callback`
- **Request user authorization (OAuth) during installation:** off.
- **Webhook:** active, URL `https://<your domain>/webhooks/github`, and a random **secret** (`openssl rand -hex 32`).

Repository permissions:

| Permission      | Access       | Used for                                                   |
| --------------- | ------------ | ---------------------------------------------------------- |
| Contents        | Read & write | cloning, and pushing `loveseat/<KEY>` branches             |
| Issues          | Read & write | labelled issues, posting Questions and Reports as comments |
| Pull requests   | Read & write | the PRs a Run opens with `gh`                              |
| Checks          | Read-only    | Accept merges only when the check runs passed              |
| Commit statuses | Read-only    | Accept merges only when the commit statuses passed         |
| Deployments     | Read-only    | CI previews, through the Deployment status event           |
| Metadata        | Read-only    | required by GitHub; also used to check who may write       |

An App created before Accept read CI lacks **Checks** and **Commit statuses**. Add both on the App's settings page, then accept the new permissions on each installation (GitHub asks the account owner under **Settings › GitHub Apps**). Until then GitHub answers 403 and Accept refuses, naming the permission to grant.

Subscribe to these events: **Issues**, **Issue comment**, **Issue dependencies** and **Deployment status**. A labelled issue that GitHub marks as _blocked by_ an open issue gets its Work Item at once, but its Triage waits until every blocker closes or is unlinked. The Issue dependencies event tells Loveseat when a link changes; it needs only the Issues permission the App already has. A successful deployment of a `loveseat/<KEY>` branch with an environment URL becomes that Work Item's CI preview, which Showcase prefers over a preview it uploads itself when it is for the latest commit. Installation events (`installation`, `installation_repositories`) come without subscribing.

Loveseat acts on an issue's label, edit, close, reopen or comment only when the person behind it has write access to the repository, or when it comes from a GitHub App. Anyone else can still do these things on GitHub, but Loveseat ignores them, and the manager logs each event it ignores. When that leaves an issue and its Work Item out of step, a writer can edit the title or the body (Loveseat takes each only from a writer's edit that changes it), close or reopen the issue, or add the label again. A **blocker** closing counts whoever closes it, as Loveseat then only reads what GitHub says about the blocked issue.

On the App's page, then:

1. Note the **App ID** and the **Client ID**, and generate a **client secret**.
2. Generate a **private key**. GitHub downloads a `.pem` file.
3. **Install App** on the repositories Loveseat should work on. Loveseat lists them in the New project dialog.

## 2. Prepare the host

On a VPS with Docker and the compose plugin:

```sh
git clone <this repo> loveseat && cd loveseat
cp .env.example deploy/.env
```

Edit `deploy/.env`:

```sh
PUBLIC_URL=https://loveseat.example.com
GITHUB_CLIENT_ID=Iv1....
GITHUB_CLIENT_SECRET=...
GITHUB_APP_ID=123456
GITHUB_APP_PRIVATE_KEY=/run/secrets/github-app.pem
GITHUB_WEBHOOK_SECRET=<the webhook secret>
ALLOWED_GITHUB_LOGINS=your-login,a-colleague
DEV_LOGIN=
SECRET_KEY=<openssl rand -base64 32>
DOCKER_GID=<stat -c %g /var/run/docker.sock>
GITHUB_TOKEN=<optional PAT, only for ad-hoc Runs from the Runs page>
```

`PUBLIC_URL` is the https address Pangolin serves. The manager builds the OAuth callback and the links in its GitHub comments from it, and sets its cookies `Secure` in production, so it never needs the proxy's `X-Forwarded-*` headers.

Put the App's private key in `deploy/secrets/`, which compose mounts read-only at `/run/secrets`. The manager runs as uid 1000, so the file must be readable by it:

```sh
mkdir -p deploy/secrets && cp ~/Downloads/<app>.private-key.pem deploy/secrets/github-app.pem
sudo chown 1000 deploy/secrets/github-app.pem && chmod 400 deploy/secrets/github-app.pem
```

Instead of a file, `GITHUB_APP_PRIVATE_KEY` can hold the PEM on one line: `awk 'NF {printf "%s\\n", $0}' key.pem`.

Leave `DEV_LOGIN` empty: the manager refuses to start with it in production. Compose sets `NODE_ENV=production` itself, and the image sets `DATABASE_PATH=/data/loveseat.db`. Compose also puts the worker containers on its network, `loveseat` (`WORKER_NETWORK`), where they reach the MCP server at `http://manager:3000/mcp` (`WORKER_MCP_URL`) and the model forwarder at `http://manager:3000/forward/...`. That traffic never leaves the host and does not pass through Pangolin.

Compose publishes the manager on `127.0.0.1:3000`. Change it with `BIND_ADDRESS` and `HOST_PORT` in `deploy/.env`; bind to `0.0.0.0` only if the proxy reaches this host over the network, and firewall the port then.

Set `WORKER_MEMORY`, e.g. `4g`, to cap the memory of each Run's container. Without it, one heavy Run can use up the host's memory and take Docker down with it. Runs may run side by side, so leave room for as many as your Runners' concurrency allows, plus the manager and Docker.

`SECRET_KEY` encrypts Runner API keys in the database; keep it, since a new key makes the stored ones unreadable. `DOCKER_GID` lets the manager, which runs as `node`, use the Docker socket.

## 3. Build the worker images

Runs start containers on the same host: Claude Code Runs from `loveseat-worker-claude`, Codex Runs from `loveseat-worker-codex`. Build the ones your Runners need:

```sh
docker build -t loveseat-worker-claude --target claude worker
docker run --rm loveseat-worker-claude claude --version
docker build -t loveseat-worker-codex --target codex worker
docker run --rm loveseat-worker-codex codex --version
```

Rebuild them to update Claude Code or Codex (bump `CLAUDE_CODE_VERSION` or `CODEX_VERSION` in `worker/Dockerfile`). For a dry run without model cost, build the stub, which plays either vendor, and set `WORKER_IMAGE_CLAUDE` and `WORKER_IMAGE_CODEX` to `loveseat-worker-stub`:

```sh
docker build -t loveseat-worker-stub -f worker/stub/Dockerfile worker
```

## 4. Start

```sh
docker compose -f deploy/compose.yml up -d --build
docker compose -f deploy/compose.yml logs -f manager
curl http://127.0.0.1:3000/healthz
```

The SQLite database lives in the `loveseat-data` volume. Back it up with `docker compose -f deploy/compose.yml cp manager:/data ./backup`, which copies the WAL files alongside the database.

## 5. Expose it through Pangolin

In Pangolin, add an HTTP resource for your domain (the one in `PUBLIC_URL`) with SSL on, on a site that can reach the manager. Pangolin handles the certificate and the DNS record points at Pangolin, not necessarily at this host.

### Option A: Pangolin on the same host

Pangolin's Traefik runs in a container, so it cannot reach the host's `127.0.0.1`. Attach the manager to Pangolin's Docker network instead (the installer names it `pangolin`; check with `docker network ls`) with `deploy/compose.override.yml`:

```yaml
services:
  manager:
    networks: [default, pangolin]

networks:
  pangolin:
    external: true
```

Run compose with both files, `docker compose -f deploy/compose.yml -f deploy/compose.override.yml up -d --build`, and give the resource the local site with target `http://manager:3000`. The host port is then unused; keep it on loopback or drop it.

### Option B: Pangolin elsewhere, newt on this host

Create a newt site in Pangolin and run newt on the Loveseat host with the id and secret it gives you. Either run newt with host networking (`network_mode: host`, or the binary) and target `http://localhost:3000`, or put the newt container on the `loveseat` network and target `http://manager:3000`:

```yaml
services:
  newt:
    image: fosrl/newt
    restart: unless-stopped
    environment:
      PANGOLIN_ENDPOINT: https://pangolin.example.com
      NEWT_ID: <id>
      NEWT_SECRET: <secret>
    networks: [loveseat]

networks:
  loveseat:
    external: true
```

### Pangolin's authentication

Loveseat signs users in with GitHub and only lets in `ALLOWED_GITHUB_LOGINS`, so the simple choice is to turn Pangolin's authentication off for the resource.

If you keep Pangolin's SSO in front, add resource rules that **Always Allow** (bypass auth):

- `/webhooks/github`: GitHub's servers post the App's webhooks here and cannot sign in to Pangolin. Without it, labelled issues and comments never reach Loveseat. Each delivery is checked against `GITHUB_WEBHOOK_SECRET`.
- `/auth/github/callback`: the browser comes back from github.com here. It works without the rule when Pangolin's session cookie survives the cross-site redirect, but the rule rules out a sign-in loop, and the route checks its own OAuth state cookie.

`/mcp` and `/forward/*` need no rule: worker containers reach them as `http://manager:3000` on the `loveseat` network, not through Pangolin, and both refuse a request without a running Run's token.

Pangolin's Traefik streams the Run transcripts (server-sent events) without buffering; the manager also sends `X-Accel-Buffering: no` for proxies that need it. Don't add a buffering middleware to the resource.

## 6. Add a Runner and a Project

On the **Runners** page, choose what it runs, Claude Code or Codex, and add one of:

- **API key:** paste an Anthropic or OpenAI API key. It is stored encrypted and never shown again. The key never enters a container: a Run gets a token that works only while it runs, and sends its model requests through the manager (`/forward/anthropic` or `/forward/openai`), which swaps the token for the key.
- **Subscription:** the Runner gets its own Docker volume with a random name, such as `loveseat-claude-3f9a1c2e`. Sign it in once by running the command the Runners page shows, on the host:

  ```sh
  docker run -it --rm -v loveseat-claude-<suffix>:/claude loveseat-worker-claude claude auth login
  ```

  Follow the link it prints and paste the code back. Every Run on that Runner mounts the volume at `/claude`. Deleting the Runner also removes its volume. Before a Run, the manager checks the sign-in in a short-lived container on the volume; a signed-out Runner fails the Phase with this command, and shows in the Inbox until you sign it in and Retry. The Runners page shows each sign-in, when Claude's expires, and warns a week ahead.

  A Codex Runner on a ChatGPT subscription gets a volume such as `loveseat-codex-7d2e90b1`, mounted at `/codex`, and signs in with a device code:

  ```sh
  docker run -it --rm -v loveseat-codex-<suffix>:/codex loveseat-worker-codex codex login --device-auth
  ```

  Turn device codes on in ChatGPT's security settings first (or ask the workspace's admin). Codex keeps the sign-in in `auth.json` on the volume and refreshes it there; each Run writes its `config.toml` beside it, which holds no secret. Such a Runner runs one Run at once.

Then, on the **Projects** page, **New project**: pick a repository the App is installed on, a key such as `WEB`, the label (default `loveseat`) and the default Runner. To run a Phase on another Runner, such as Review on Codex, edit the Project and set it under **Runners per Phase**. Labelling an issue there creates Work Item `WEB-1`; **Run** on its page starts the agent.

## 7. Artifacts and Showcase (optional)

Showcase needs the artifacts Worker on Cloudflare. Deploy it as `apps/artifacts/README.md` describes, then add `ARTIFACTS_URL`, `ARTIFACTS_SIGNING_SECRET` and `PREVIEW_HOST_SUFFIX` to `deploy/.env` and restart. Projects choose on their settings whether Showcase builds and uploads a preview, waits for a CI deployment, or has none.

### Previews behind Cloudflare Access

To put previews behind a Cloudflare login, add a self-hosted Access application for subdomain `*-preview` on your zone (one label, matching `PREVIEW_HOST_SUFFIX`), with an Allow policy for your people. Leave the artifacts host out: GitHub fetches the screenshots of public Projects in issue comments without signing in.

Showcase's headless browser can't sign in, so give it a service token:

1. **Zero Trust → Access → Service credentials → Create service token.** Copy the Client ID and Client Secret.
2. On the previews application, add a policy with action **Service Auth** that includes that service token.
3. Add both to `deploy/.env` and restart:

   ```sh
   PREVIEW_ACCESS_CLIENT_ID=<client id>.access
   PREVIEW_ACCESS_CLIENT_SECRET=<client secret>
   ```

Showcase Runs, and no other Phase, get the token. Their browser adds it to requests for preview hosts only, so the sites a preview loads fonts or scripts from never see it, and it is redacted from transcripts. Access gives service tokens no cookie, which is why the token itself has to go to the Run. Give it nothing but the Service Auth policy on the previews application. A preview deployed by the Project's CI is not behind this Access application and needs nothing.

## 8. Private files (optional)

Some repositories can't hold everything their Runs need, such as exported art or test recordings that must never be in Git. Tick **Private files** when you create or edit the Project. Loveseat then makes a Docker volume with a random name, such as `loveseat-files-3f9c2a1b`, labelled `loveseat.project=<KEY>`. Every Work Item Run of the Project mounts it read-only at `/files`, with `LOVESEAT_FILES=/files` set, on Claude Code and Codex Runners alike. Runs started by hand don't get it. Say in the repository's own `AGENTS.md` what is in there; the brief tells the Agent where the files are and never to commit, attach or preview them.

Fill the volume from the machine that holds the files, in their folder. The Project page shows both commands with the Project's volume name:

```sh
# Add or replace files
COPYFILE_DISABLE=1 tar -cf - . | ssh <host> 'docker run -i --rm -v loveseat-files-<suffix>:/files alpine sh -c "tar -xf - -C /files && chmod -R a+rX /files"'

# Replace everything: empties the volume first
COPYFILE_DISABLE=1 tar -cf - . | ssh <host> 'docker run -i --rm -v loveseat-files-<suffix>:/files alpine sh -c "find /files -mindepth 1 -delete && tar -xf - -C /files && chmod -R a+rX /files"'
```

`<host>` is the Loveseat host's SSH name, for a user who may run `docker` there. `COPYFILE_DISABLE=1` stops macOS `tar` adding `._*` files and does nothing to GNU `tar`. The `chmod` matters: Runs read as the `worker` user, not root.

If the volume has gone from Docker when a Run starts, the Run fails before any container starts and names the volume. Untick and tick **Private files** to make a new one, fill it, then Retry.

Unticking **Private files** stops mounting the volume but keeps it and its files; ticking it again brings them back. Deleting the Project asks you to confirm, then removes the volume too. To find volumes left on the host:

```sh
docker volume ls --filter label=loveseat.project
```

### The exact-copy check

When Implement or Integrate finishes, and again before Accept merges, Loveseat compares every commit on the Work Item's branch, and at Implement on each Part's branch, with the Git blob hashes of the files in the volume. Files that are empty, or also on the default branch, don't count. A match fails the Phase, or refuses Accept, and names each file. The branch is already on GitHub by then: delete it there, with any pull request from it, then run Implement again. If GitHub can't be read, the Phase fails too, and Retry checks again.

Hashing gigabytes takes a while, so Loveseat lists the volume's files once and keeps the list. Press **Refresh file list** on the Project page after every fill; until you do, branches are compared with the old list. The first check lists them if there is no list yet.

Be clear about what this does. An Agent has a push token and internet access, so nothing here stops one that means to leak the files. The check catches the likely failure, an exact copy committed by accident. It doesn't catch changed copies (a converted picture, a cut recording), screenshots, Git LFS pointers, or attachments and Previews, which go straight to the artifacts Worker.

### Private attachments

A Project with **Private attachments** on, the default for repositories GitHub doesn't report as public, stores what its Runs upload under `private/` on the Worker, which serves those files only with a short-lived read token. The manager mints one and serves the file at `/api/attachments/<id>/content` to signed-in Users, and the Report on GitHub counts the screenshots and videos and links to the Work Item instead of showing them. Files uploaded before the setting was turned on stay public.

## Update

```sh
deploy/update.sh
```

It pulls `main`, builds the worker images and the manager, and then restarts the manager and waits until it is healthy. If a build fails, the running version stays up. Afterwards it clears build cache not used in the past week. While a Run is in progress it stops without restarting; `--force` restarts anyway.

A Run that was running when the manager restarted is marked failed and its container removed; queued Runs start again. `update.sh` only sees Runs whose container has started, so a Run still building its Project's image fails on restart too; Retry it.

### Project images

A Project whose repository has a `.loveseat/Dockerfile` (see [the Repository guide](../docs/repository.md#a-custom-worker-image)) gets its own image per vendor, built on the worker image and tagged `loveseat-project-<key>-<vendor>`, such as `loveseat-project-love-claude`. Expect about one image per Project and vendor on disk; list them with:

```sh
docker images --filter label=loveseat.project
```

The label `loveseat.project-image` holds a hash of the Dockerfile and the ID of the worker image it was built on. When either changes, the next Run rebuilds the image, so after `update.sh` rebuilds the worker images, each Project's next Run is slower. The replaced image loses its tag, and `update.sh`'s `docker image prune -f` removes it. A build may take 20 minutes at most. Images of deleted or archived Projects stay until you remove them with `docker rmi`.

Migrations apply when the manager starts.

When an update changes the artifacts Worker, deploy it first (`wrangler deploy`, as `apps/artifacts/README.md` describes), then run `update.sh`: a newer manager may ask the Worker for files an older Worker doesn't serve.
