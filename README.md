# Loveseat

A lighter TypeScript rewrite of Sofa, the software factory: a labelled GitHub issue becomes a Work Item that moves through Phases, and each Phase runs Claude Code or Codex in a fresh container. Loveseat collapses Sofa's services into one manager process (Hono + SQLite) that also serves the web app, deployed with `docker compose` behind a reverse proxy such as Pangolin.

Milestone 4 is the flow engine. Labelling an issue in a Project's repository creates a Work Item and starts its Flow: Triage, Spec, Plan, Implement, Review, Integrate, Showcase and Validate. Each Phase runs Claude Code in fresh containers, one per Agent (a Panel of planners, two reviewers, a lead), on the model its Agent's Level picks. Agents read the item through the manager's MCP server and end by calling `finish` or, in the Spec, `ask`. The Spec and the Plan wait for approval, and Validate waits for **Accept**, which squash-merges the pull request once its CI is green; all of it shows in the **Inbox**. A small Track skips the Spec and the Plan; Review findings loop back to Implement at most twice. The Report is one issue comment, edited as the Phases move.

Accept reads the check runs (the latest run of each check in each check suite) and commit statuses of the pull request's head and merges that commit only, so a push made since is refused by GitHub. It merges when every check passed (`success`, `neutral` or `skipped`) or the repository has no CI at all. It refuses, naming the checks, while one still runs or when one failed (send it back to Implement then), and when GitHub can't be read; the Work Item keeps waiting for validation. To merge anyway, merge on GitHub. The App needs **Checks** and **Commit statuses** read access for this (see `deploy/README.md`).

Milestone 5 adds Showcase. A Cloudflare Worker (`apps/artifacts`) keeps Run attachments and serves each branch's preview from R2. In Showcase, an Agent with a headless Chromium (Playwright MCP) opens the preview, walks the acceptance criteria, uploads screenshots and finishes with a Validation guide: checks with steps, the expected result, a screenshot and pass, fail or not checked. The guide shows in the **Inbox** next to **Accept**, on the Work Item's **Validation** tab and in the Report. The preview is a CI deployment of the latest commit (the `deployment_status` webhook) or, failing that, a build the Agent uploads with `preview_upload`. Without the Worker configured, Showcase is skipped with a reason.

A repository declares how its preview is built in `.loveseat/preview.json`: `{ "build": "<shell command>", "dir": "<folder>" }`. The Showcaser runs `build` from the root of a fresh clone (it installs for itself) and publishes `dir`, a folder relative to the root, with `preview_upload`; it builds nothing else, so every Showcase starts the same way. Without the file, it builds with the Project's own build. Loveseat declares its own: `pnpm build:preview` builds the web app into `apps/web/dist-sample` with an in-browser sample backend (`apps/web/src/sample/`), so the static site shows every page with sample data and needs no manager. `pnpm --filter @loveseat/web dev:sample` runs that sample app locally.

A repository adds tools to its Runs, such as an SDK the worker image lacks, in `.loveseat/Dockerfile`. Before a Work Item Run starts, the manager reads the file from the default branch (never from the Work Item's branch, so a change an Agent proposes takes effect once it is merged) and builds it on the Run's worker image, which it passes as the build arg `LOVESEAT_WORKER`, so one file serves both vendors. The file must declare `ARG LOVESEAT_WORKER` and start its final stage `FROM ${LOVESEAT_WORKER}`; Loveseat won't build one whose final stage starts from anything else. Switch to `USER root` to install things: Loveseat appends `USER worker`, so the Agent never runs as root. Leave `ENTRYPOINT`, `CMD` and `WORKDIR` as they are. The build context holds only the file, so `COPY` and `ADD` from the repository don't work, and Docker's classic builder builds it, so BuildKit features such as `RUN --mount` are out and `TARGETARCH` isn't set (use `dpkg --print-architecture`). The image is built once per vendor and reused until the file or the worker image changes; the Run's transcript says whether it was built or reused. A build that fails, or takes longer than 20 minutes, fails the Run with Docker's error, and its transcript holds the last 200 lines of the build output; Loveseat never falls back to the standard image. Without the file, and for Runs started by hand, Runs use the standard image. For .NET, matching the SDK channel to the repository's `global.json`:

```dockerfile
ARG LOVESEAT_WORKER
FROM ${LOVESEAT_WORKER}
USER root
RUN apt-get update && apt-get install -y --no-install-recommends libicu-dev && rm -rf /var/lib/apt/lists/*
RUN curl -fsSL https://dot.net/v1/dotnet-install.sh | bash -s -- --channel 10.0 --install-dir /usr/share/dotnet \
 && ln -s /usr/share/dotnet/dotnet /usr/local/bin/dotnet
USER worker
```

Milestone 6 adds Codex as a second vendor. A Runner is Claude Code or Codex, on an API key or a subscription (a Claude or ChatGPT sign-in on the Runner's own volume), and every Phase runs on either. A Project runs each Phase on its default Runner unless its **Runners per Phase** pins one, say Claude Code to build and Codex to review; Retries and answered Questions resolve the Runner the same way. An Agent's Level picks its vendor's model (`MODEL_<VENDOR>_<LEVEL>`). Codex's `codex exec --json` transcript becomes the same entries as Claude Code's; Codex reports tokens but no cost, so its Runs show `—` for cost. A Codex Runner on a ChatGPT subscription runs one Run at once, because Codex rotates the sign-in's refresh token as it runs and two Runs would sign each other out.

After milestone 6, a Level also picks a reasoning effort (`EFFORT_<VENDOR>_<LEVEL>`: low, medium and high by default), which Codex gets as `model_reasoning_effort` and Claude Code as `--effort`; the Run page and the timeline show it beside the model. API keys stay in the manager: a Run's container gets a short-lived token and the manager's `/forward/anthropic` or `/forward/openai` as its base URL, and the manager swaps the token for the key on the way to the vendor. Before a Run on a subscription Runner, the manager checks the sign-in in a short-lived container on its volume (`claude auth status` or `codex login status`); a signed-out Runner fails the Phase at once with the command that signs it in, shows on the Home page and in the Inbox, and the Runners page shows each sign-in with its expiry.

A big full-Track Work Item can split its Implement into **Parts**. The Plan's Lead may finish with 2 to 5 Parts, each with a title, a scope and the earlier Parts it depends on, and the User who approves the Plan approves the split too (the Plan tab shows it). While the Work Item has no pull request, Implement then runs one Builder per Part on its own branch, `loveseat/<KEY>-plan-<id>-part-<n>`, named after the approved Plan (so Retry and Run again of Implement continue the same branches, while a new split after the Plan runs again starts fresh ones) and cut from `loveseat/<KEY>` when that is on GitHub and from the main branch otherwise. A Part starts once the Parts it depends on are done, so independent Parts run side by side, but only up to the Runner's concurrency. A Part's Builder merges its dependencies' branches first, pushes only its own branch and opens no pull request. Once every Part is done, the Integrator merges every Part branch into `loveseat/<KEY>`, runs the tests and opens the one pull request, and Review, Integrate, Showcase and Validate go on as before. Review loops and send-backs from Validate run a single Builder. A failed or blocked Part fails Implement; Retry reruns only the Parts that aren't done, then the Integrator. The Overview, the Runs page and the Report show each Part and where it stands. Parts live in Loveseat: they are not GitHub sub-issues, and their branches stay on GitHub after Accept.

An issue label brings a **Persona**, a named area of expertise with its own instructions, into its Work Item's Flow: `persona:ui-designer`, for example. In Spec, Implement (each Part's Builder too), Integrate and Showcase the Persona shapes the Phase's Agent: its brief gains the Persona's instructions, and the Persona's Level, if it has one, replaces the Agent's. In Plan and Review it joins the Panel as one more Agent. The Built-in Personas are `accessibility-specialist`, `backend-engineer`, `performance-engineer`, `qa-tester`, `security-engineer`, `tech-writer`, `ui-designer` and `ux-engineer`; the Project page shows which Phases each applies to. At most one applies to a Phase, the first alphabetically by slug. Labels can change while the Work Item runs: a Phase picks its Persona when it starts, a Retry keeps it and Run again picks afresh. The Report names the Persona of each Phase, and any that were passed over or don't exist.

A repository adds its own Personas, or replaces a Built-in one of the same slug, in `.loveseat/personas/<slug>.md`, read from the default branch as each Phase starts. A file is at most 8 KB. `phases` lists any of `spec`, `plan`, `implement`, `review`, `integrate` and `showcase`; `level` (`easy`, `medium` or `hard`) is optional. The text before the first `## ` heading goes into every brief that uses the Persona, and a `## <Phase name>` section only into that Phase's. An invalid file is left out, and the Project page says why. When GitHub can't be read within 10 seconds, the Phase runs with the Built-in Personas and the Report says so.

```md
---
name: Game Designer
phases: [plan, review]
level: hard
---

You care whether the game stays fun: pacing, difficulty and rewards that fit the effort.

## Review

Raise a Finding for each change that makes a level unfair or a reward meaningless.
```

An issue can run one of the repository's own **skills** instead of a designed change. A skill is an Agent Skill: a folder in `.agents/skills/` or `.claude/skills/` on the main branch holding `SKILL.md`, whose frontmatter gives its `name` and `description` and whose text says what to do, plus any scripts it names. Label the issue `skill:<folder>` together with the Project's label (a `skill:` label added later doesn't turn an existing Work Item into a skill run), and its description becomes the skill's input. Triage, Spec and Plan are skipped, and Implement runs one **Skill Runner**, which follows the `SKILL.md` the brief points at, so it works the same on Claude Code and Codex; when both folders hold the slug, `.agents/skills` wins. A skill that changes the repository opens a pull request, and the Work Item goes through Review, Integrate, Showcase and Validate like any change. A skill that changes nothing puts what it produced in its Contribution: Review, Integrate and Showcase are skipped, and **Accept** ends the Work Item done without merging. The skill is read as Implement starts: a missing label, two `skill:` labels, a missing or invalid `SKILL.md` or an unreachable GitHub fails Implement with what to fix, and Retry reads it again. The Project page lists the repository's skills and any invalid ones. See `docs/specs/skills.md`.

## Layout

```
apps/manager/     Hono API on Node: SQLite (Drizzle), GitHub OAuth sign-in, serves the built web app
apps/artifacts/   Cloudflare Worker + R2: Run attachments and branch previews (see its README)
apps/web/         React SPA: Vite, Tailwind 4, shadcn/ui, TanStack Router + Query (shell ported from Sofa)
packages/shared/  zod schemas and API types shared by both
worker/           Worker image (targets `claude` and `codex`), its entrypoint and run scripts; worker/stub/ plays either vendor
deploy/           Dockerfile, compose.yml and VPS steps (behind Pangolin)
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

To start Runs, build a worker image. The stub costs nothing; an API-key Runner on it needs no real key, and a subscription Runner signs in for free with the command the Runners page shows:

```sh
pnpm worker:build:stub
WORKER_IMAGE_CLAUDE=loveseat-worker-stub WORKER_IMAGE_CODEX=loveseat-worker-stub pnpm dev
```

The stub plays Claude Code or Codex, as the Run's Runner says, so a mixed-vendor Flow runs for free. With `WORKER_ENV=LOVESEAT_STUB_BLOCK_LEAD=1`, the Review's Lead finishes blocked once, to try a Retry. `pnpm worker:build` builds the real `loveseat-worker-claude`, and `pnpm worker:build:codex` the real `loveseat-worker-codex`. Add a Runner on the Runners page, then **New run** on the Runs page. Docker is reached through dockerode's defaults (`DOCKER_HOST` or the local socket).

To run it the way production does: `pnpm build && pnpm start`, then open http://localhost:3000.

Other commands: `pnpm typecheck`, `pnpm test`, `pnpm lint`, `pnpm format`.

## Test GitHub intake locally

1. Create a channel at https://smee.io/new.
2. Create a dev GitHub App as `deploy/README.md` describes, with these changes: the webhook URL is the smee channel, the callback is `http://localhost:5173/auth/github/callback`, and you install it on a throwaway repository.
3. In `.env`, set `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `GITHUB_APP_ID`, `GITHUB_APP_PRIVATE_KEY` (a path to the `.pem` works), `GITHUB_WEBHOOK_SECRET` and `SMEE_URL`. For a free run, also set `WORKER_IMAGE_CLAUDE` and `WORKER_IMAGE_CODEX` to `loveseat-worker-stub` after `pnpm worker:build:stub`.
4. Run `pnpm dev` and, in a second terminal, `pnpm dev:webhooks`.
5. Add a Runner, then on **Projects** choose **New project**: pick the repository, a key such as `WEB`, the label `loveseat` and the Runner.
6. Label an issue `loveseat`. `WEB-1` shows on **Work Items** and its Triage starts on its own.

The Run's container reaches the manager at `http://host.docker.internal:3000/mcp` (`WORKER_MCP_URL`). The stub plays every Phase: its Triage picks the small Track unless `WORKER_ENV=LOVESEAT_STUB_TRACK=full`, its reviewers raise one Finding each, its lead fixes them in the first loop and dismisses them after, and its Implement reports pull request `LOVESEAT_STUB_PR` (default 1), or none with `LOVESEAT_STUB_PR=none`, as a skill that changes nothing does. With `LOVESEAT_STUB_PARTS=3` (2 to 5) the Plan's Lead splits Implement into that many Parts, the last depending on all the others; each Part's Builder finishes with `{}` and the Integrator reports `LOVESEAT_STUB_PR`. With `LOVESEAT_STUB_ASK=1` the Spec's lead asks a Question first; answer it on the issue or in the **Inbox** and the Spec runs again. Approve the gates and Accept in the **Inbox**.

To run Showcase locally, start the artifacts Worker with `pnpm dev:artifacts` and set the four `ARTIFACTS_*`/`PREVIEW_HOST_SUFFIX` values from `apps/artifacts/README.md`; previews then answer at `http://<branch slug>--<project>.localhost:8787`. The stub's Showcase uploads a screenshot and finishes with a two-check guide; with `WORKER_ENV=LOVESEAT_STUB_PREVIEW=1` it also uploads a small site as the preview.

To try the Flow without GitHub at all, set `FAKE_GITHUB=octocat/Hello-World`: the manager uses an in-memory GitHub that logs comments and merges, every Project gets that public repository, and you send `issues.labeled` webhooks signed with `GITHUB_WEBHOOK_SECRET` yourself.

## Environment

| Variable                   | Default                                 | Meaning                                                                                                             |
| -------------------------- | --------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `NODE_ENV`                 | `development`                           | `production` sets secure cookies, requires GitHub credentials, forbids `DEV_LOGIN`.                                 |
| `PORT`                     | `3000`                                  | Manager port.                                                                                                       |
| `DATABASE_PATH`            | `./data/loveseat.db`                    | SQLite file, relative to `apps/manager`. Opened in WAL mode; migrations run at startup.                             |
| `PUBLIC_URL`               | `http://localhost:$PORT`                | Public origin of the app; the OAuth callback is `$PUBLIC_URL/auth/github/callback`.                                 |
| `GITHUB_CLIENT_ID`         |                                         | The GitHub App's OAuth client id.                                                                                   |
| `GITHUB_CLIENT_SECRET`     |                                         | The GitHub App's OAuth client secret.                                                                               |
| `GITHUB_APP_ID`            |                                         | The GitHub App's id. With the private key, it turns on Projects and Run tokens.                                     |
| `GITHUB_APP_PRIVATE_KEY`   |                                         | The App's private key: the PEM (newlines may be `\n`) or a path to the `.pem`.                                      |
| `GITHUB_WEBHOOK_SECRET`    |                                         | Verifies `/webhooks/github`; the route is off without it.                                                           |
| `SMEE_URL`                 |                                         | Dev only: the smee.io channel `pnpm dev:webhooks` forwards from.                                                    |
| `ALLOWED_GITHUB_LOGINS`    | empty                                   | Comma-separated GitHub logins that may sign in. Empty lets anyone in.                                               |
| `DEV_LOGIN`                | off                                     | `1` adds `/auth/dev`, which signs in a fake dev user. Refused in production.                                        |
| `WEB_DIST`                 | `apps/web/dist`                         | Built SPA to serve. Served whenever it exists; in dev Vite serves the SPA.                                          |
| `WORKER_IMAGE_CLAUDE`      | `$WORKER_IMAGE`                         | Image a Claude Code Run starts.                                                                                     |
| `WORKER_IMAGE`             | `loveseat-worker-claude`                | The older name for `WORKER_IMAGE_CLAUDE`.                                                                           |
| `WORKER_IMAGE_CODEX`       | `loveseat-worker-codex`                 | Image a Codex Run starts.                                                                                           |
| `GITHUB_TOKEN`             | empty                                   | Optional PAT for ad-hoc Runs; Work Item Runs get an installation token for their repo.                              |
| `WORKER_MCP_URL`           | `http://host.docker.internal:$PORT/mcp` | Where worker containers reach the MCP server. Compose uses `http://manager:3000/mcp`.                               |
| `WORKER_NETWORK`           | empty                                   | Docker network for worker containers; compose sets `loveseat`.                                                      |
| `WORKER_MEMORY`            | empty                                   | The most memory each Run's container may use, e.g. `512m` or `4g`; empty means no limit.                            |
| `SECRET_KEY`               | dev-only value                          | Encrypts Runner API keys (AES-256-GCM). Required in production.                                                     |
| `WORKER_ENV`               | empty                                   | Extra `KEY=VALUE,...` env for every worker container, e.g. `LOVESEAT_STUB_DELAY=20`.                                |
| `MODEL_CLAUDE_EASY`        | `$MODEL_EASY`, else `haiku`             | Claude Code's model for Agents of Level easy (the Triager).                                                         |
| `MODEL_CLAUDE_MEDIUM`      | `$MODEL_MEDIUM`, else `sonnet`          | Claude Code's model for Agents of Level medium.                                                                     |
| `MODEL_CLAUDE_HARD`        | `$MODEL_HARD`, else `opus`              | Claude Code's model for Agents of Level hard (the lead, the builder).                                               |
| `MODEL_CODEX_EASY`         | `gpt-6.1-terra`                         | Codex's model for Level easy.                                                                                       |
| `MODEL_CODEX_MEDIUM`       | `gpt-6.2-sol`                           | Codex's model for Level medium.                                                                                     |
| `MODEL_CODEX_HARD`         | `gpt-6.3-astra`                         | Codex's model for Level hard.                                                                                       |
| `EFFORT_<VENDOR>_<LEVEL>`  | `low`, `medium`, `high`                 | Reasoning effort per vendor and Level, e.g. `EFFORT_CODEX_HARD=xhigh`. Empty leaves the CLI's.                      |
| `FORWARD_ANTHROPIC_URL`    | `https://api.anthropic.com`             | Where the forwarder sends Claude Code's API-key requests.                                                           |
| `FORWARD_OPENAI_URL`       | `https://api.openai.com`                | Where the forwarder sends Codex's API-key requests.                                                                 |
| `ARTIFACTS_URL`            |                                         | The artifacts Worker's public origin. With the secret, it turns on attachments and Showcase.                        |
| `WORKER_ARTIFACTS_URL`     | `$ARTIFACTS_URL`                        | Where worker containers reach the Worker; in dev `http://host.docker.internal:8787`.                                |
| `ARTIFACTS_SIGNING_SECRET` |                                         | Signs upload tokens; the Worker's secret of the same name.                                                          |
| `PREVIEW_HOST_SUFFIX`      |                                         | Previews answer at `<branch slug>--<project>$PREVIEW_HOST_SUFFIX`; starts with `.` or `-`. Empty: only CI previews. |
| `FAKE_GITHUB`              | off                                     | Dev only: `owner/name` swaps the GitHub App for an in-memory fake. Refused in production.                           |
| `DOCKER_HOST`              | local socket                            | Read by dockerode to reach Docker.                                                                                  |
| `BIND_ADDRESS`             | `127.0.0.1`                             | Deploy only: the host address compose publishes the manager on, for Pangolin or newt.                               |
| `HOST_PORT`                | `3000`                                  | Deploy only: the host port compose publishes the manager on.                                                        |
