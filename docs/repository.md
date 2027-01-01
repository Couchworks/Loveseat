# Repository guide

This guide is for the maintainers of a Loveseat Project's repository and for their agents: it lists everything the repository can declare for Loveseat, where each thing goes and how Loveseat reads it. Agents in Loveseat Runs read it with the `read_repository_guide` tool; what the operator of a Loveseat host sets up is in [deploy/README.md](https://github.com/Couchworks/Loveseat/blob/main/deploy/README.md).

Loveseat takes a labelled GitHub issue as a Work Item and moves it through Phases: Triage, Spec, Plan, Implement, Review, Integrate, Showcase and Validate. Each Phase runs Agents, on Claude Code or Codex, in fresh containers, each with a clone of the repository. The Work Item's branch is `loveseat/<KEY>`, such as `loveseat/WEB-12`, and its pull request goes to the default branch.

## At a glance

| What                                   | Where                                                           | Read from                                      | Without it                                          |
| -------------------------------------- | --------------------------------------------------------------- | ---------------------------------------------- | --------------------------------------------------- |
| [Labels](#labels)                      | the issue                                                       | the issue, as labels change                    | no Work Item                                        |
| [Conventions](#agentsmd)               | `AGENTS.md`                                                     | the branch each Run works on                   | Agents guess the conventions                        |
| [Preview build](#previews)             | `.loveseat/preview.json`                                        | the Work Item's branch, in Showcase            | the Showcaser uses the repository's own build       |
| [CI Preview](#ci-previews)             | a GitHub deployment of `loveseat/<KEY>`                         | the `deployment_status` event                  | the Showcaser builds the Preview itself             |
| [Captures](#captures)                  | `.loveseat/captures.json`                                       | the Work Item's branch, in Showcase            | every check of a captures Showcase is `not_checked` |
| [Worker image](#a-custom-worker-image) | `.loveseat/Dockerfile`                                          | the default branch, before each Work Item Run  | the standard worker image                           |
| [Personas](#personas)                  | `.loveseat/personas/<slug>.md`                                  | the default branch, as each Phase starts       | the Built-in Personas only                          |
| [Skills](#skills)                      | `.agents/skills/<slug>/SKILL.md` or `.claude/skills/<slug>/...` | the default branch, as Implement starts        | no skills to run                                    |
| [Private files](#private-files)        | `/files` in Runs, never in the repository                       | a volume on the Loveseat host                  | no `/files`                                         |
| [Merging](#merging)                    | the pull request's checks and statuses                          | the head commit of the pull request, at Accept | a repository with no CI merges on Accept            |

Showcase, and with it Previews, CI Previews and Captures, needs the Loveseat host's artifacts Worker: on a host without one it is skipped (see [Previews](#previews)).

The JSON files have JSON Schemas, generated from the code Loveseat runs, in [docs/schemas](https://github.com/Couchworks/Loveseat/tree/main/docs/schemas): point `$schema` at them and editors check the file and explain each field.

## Labels

A label on an issue makes it a Work Item, and more labels shape its Flow.

**Path:** the labels of an issue in the Project's repository.

**Read from:** the issue. Loveseat follows each label event, but only from people with write access to the repository, or from a GitHub App.

**Rules:**

- The Project's label, `loveseat` unless the Project says otherwise, creates one Work Item for the issue and starts its Triage. Adding it again creates no second Work Item.
- An issue that GitHub marks as _blocked by_ an open issue gets its Work Item at once, but its Triage waits until every blocker closes or is unlinked.
- Closing the issue stops its Work Item; reopening it resumes it at its Phase, unless the Project's label is gone.
- `persona:<slug>` brings that [Persona](#personas) into the Flow, such as `persona:ui-designer`. Labels can change while the Work Item runs: a Phase picks its Persona when it starts, a Retry keeps it and Run again picks afresh.
- `skill:<slug>`, together with the Project's label, runs that [skill](#skills) instead of a designed change. It makes a Work Item a skill run only when it is there as the Work Item is created: a `skill:` label added later doesn't turn an existing Work Item into one. The skill it names is read as Implement starts, so on a skill Work Item a wrong or missing `skill:` label fixed later takes effect on Retry.

**When it's wrong:** a `persona:` label that names no Persona is listed in the Report. Two `skill:` labels, or one that names no skill, fail Implement with what to fix.

**Example:** the labels `loveseat` and `persona:accessibility-specialist` on one issue.

## `AGENTS.md`

Loveseat's Agents read the repository's `AGENTS.md` the way any coding agent reads a repository's conventions, and Loveseat relies on it for three things it doesn't say itself.

**Path:** `AGENTS.md` at the repository root. Claude Code reads `CLAUDE.md` instead, so give it a `CLAUDE.md` that holds the line `@AGENTS.md`.

**Read from:** the branch each Run has checked out.

**Rules:** say in it

- the arguments the [captures](#captures) command takes after `--`, when the repository declares `.loveseat/captures.json`;
- what the [private files](#private-files) at `/files` hold, when the Project has them;
- the conventions the Builders keep to: commands to build, test and lint, where things go, how to name things, and how to write commits.

**Without it:** Agents work from the code and the README, and the Showcaser can't know what the captures command takes.

**Example:** this paragraph tells the repository's own agents, in or out of Loveseat, where this guide is:

```md
## Loveseat

Loveseat's Agents work on this repository. What it can declare for them is in https://github.com/Couchworks/Loveseat/blob/main/docs/repository.md; inside a Loveseat Run, read it with the `read_repository_guide` tool.
```

## Previews

In Showcase, the Showcaser opens the change in a Preview, a static site Loveseat serves for the Work Item's branch, walks each acceptance criterion in a headless browser and takes screenshots. `.loveseat/preview.json` says how it builds that site.

**Path:** `.loveseat/preview.json`

**Read from:** the Work Item's branch, by the Showcaser, in Showcase. The manager never parses the file, so the Project page doesn't report a broken one.

**Rules:**

- `build`: a shell command the Showcaser runs from the root of a fresh clone of the Work Item's branch. It does its own install. It must not be blank.
- `dir`: the folder, relative to the repository root, that holds the static site once `build` succeeds. It must not be blank, start with `/` or a drive letter, or have a `..` segment.
- The Showcaser runs `build`, publishes `dir` as the Preview, and builds nothing else, so every Showcase starts the same way.
- Builders keep the site showing their change: when it runs on sample data, they add sample data that shows it.
- The Project's **Previews** setting decides whether the file is used:
  - `build`, the default: the Showcaser builds the Preview from this file, unless the Project's CI already deployed the head commit as a [CI Preview](#ci-previews). It needs a Loveseat host that takes uploaded Previews (`PREVIEW_HOST_SUFFIX`): on one that doesn't, Showcase is skipped unless the Project's CI deployed a CI Preview.
  - `ci`: the Showcaser waits for a [CI Preview](#ci-previews) of the head commit, for up to 5 minutes, and never builds.
  - `captures`: there is no Preview; the Showcaser runs [`.loveseat/captures.json`](#captures).
  - `none`: Showcase is skipped.
- Showcase needs the Loveseat host's artifacts Worker, which keeps its screenshots: on a host without one, Showcase is skipped in every Previews mode, whatever the repository declares. The operator sets it up as [deploy/README.md](https://github.com/Couchworks/Loveseat/blob/main/deploy/README.md#7-artifacts-and-showcase-optional) describes.
- `$schema` is allowed and ignored. The schema is https://raw.githubusercontent.com/Couchworks/Loveseat/main/docs/schemas/preview.schema.json.

**Without it:** the Showcaser builds the site on the branch with the repository's own build, as its README or `package.json` says, and publishes the built folder.

**When it's wrong:** when the file is invalid or `build` fails, the Showcaser finishes with every check `not_checked`, no Preview and the error.

**Example:**

```json
{
  "$schema": "https://raw.githubusercontent.com/Couchworks/Loveseat/main/docs/schemas/preview.schema.json",
  "build": "npm ci && npm run build -- --mode sample",
  "dir": "dist"
}
```

## CI Previews

A repository whose CI already deploys its branches can give Loveseat the Preview instead.

**Path:** a GitHub deployment made by the repository's CI, such as a GitHub Actions job with an `environment` or a hosting provider's GitHub integration.

**Read from:** GitHub's `deployment_status` event, which the Loveseat host's GitHub App subscribes to (see [deploy/README.md](https://github.com/Couchworks/Loveseat/blob/main/deploy/README.md)).

**Rules:**

- The deployment is in the Project's repository.
- Its `ref` is the Work Item's branch name, `loveseat/<KEY>` or `refs/heads/loveseat/<KEY>`, not a commit SHA. Some deploy tools default to the SHA: set the ref to the branch.
- Its status is `success` and has an `environment_url`: that URL becomes the Work Item's Preview.
- Deployments of a Part's branch (`loveseat/<KEY>-plan-<id>-part-<n>`) don't count.
- The Showcaser uses it only when it was deployed from the head commit of the pull request. With the `build` setting, a CI Preview of an older commit makes it wait a minute, up to three times, before it builds its own.

**Without it:** with the `build` setting the Showcaser builds the Preview itself; with `ci` it waits 5 minutes, then finishes with every check `not_checked`. On a host without the artifacts Worker, Showcase is skipped instead (see [Previews](#previews)).

**Example:** a GitHub Actions job that deploys each `loveseat/` branch:

```yaml
on:
  push:
    branches: ['loveseat/**']
jobs:
  preview:
    runs-on: ubuntu-latest
    environment:
      name: preview
      url: ${{ steps.deploy.outputs.url }}
    steps:
      - uses: actions/checkout@v4
      - id: deploy
        run: ./deploy-preview.sh "$GITHUB_REF_NAME" # prints url=<the deployed site> to $GITHUB_OUTPUT
```

A job with an `environment` makes a deployment whose `ref` is the branch that triggered it.

## Captures

Software that isn't a website, such as a game, a desktop app or a command-line tool, has no Preview. Instead, the repository gives a command that makes screenshots and videos of the change, and the Showcaser judges the change from those.

**Path:** `.loveseat/captures.json`

**Read from:** the Work Item's branch, by the Showcaser, in Showcase, when the Project's **Previews** setting is `captures`. The manager never parses the file.

**Rules:**

- `run`: a shell command the Showcaser runs from the root of a fresh clone of the Work Item's branch. It does its own install. It must not be blank.
- The Showcaser appends arguments after `--` that say what to capture for each acceptance criterion. The repository's `AGENTS.md` must say what those arguments are.
- `dir`: the folder, relative to the repository root, that holds the captures once `run` succeeds. It must not be blank, start with `/` or a drive letter, or have a `..` segment. The Showcaser uses only files from there.
- Images are PNG, JPEG or WebP. Videos are MP4 (H.264, which plays everywhere, Safari included) or else WebM. Each file is 20 MB at most.
- The Showcaser can't watch a video, so it never passes a check on a video alone: the command should be able to make still screenshots of the same moments. A video goes beside them for the User.
- Builders keep the command able to capture their change.
- `$schema` is allowed and ignored. The schema is https://raw.githubusercontent.com/Couchworks/Loveseat/main/docs/schemas/captures.schema.json.

**Without it:** with the `captures` setting, every check is `not_checked`. On a host without the artifacts Worker, Showcase is skipped instead (see [Previews](#previews)).

**When it's wrong:** when the file is missing or invalid, or the command fails, the Showcaser finishes with every check `not_checked`, no Preview and the error.

**Example:** `.loveseat/captures.json`

```json
{
  "$schema": "https://raw.githubusercontent.com/Couchworks/Loveseat/main/docs/schemas/captures.schema.json",
  "run": "npm ci && npm run capture",
  "dir": "captures"
}
```

and the paragraph in `AGENTS.md` that goes with it:

```md
## Captures

`npm run capture -- <scene> [--seconds <n>] [--frames <n>]` starts the game headless at `<scene>` (a file in
`scenes/`, without `.json`), plays it for `--seconds` (default 5) and writes to `captures/`: `<scene>.mp4`, and
`--frames` stills (default 3) spread over the run as `<scene>-1.png`, `<scene>-2.png`, …
Pass several scenes to capture each: `npm run capture -- menu level-1 --frames 5`.
```

## A custom worker image

A repository adds tools to its Runs, such as an SDK the worker image lacks, with a Dockerfile built on Loveseat's worker image.

**Path:** `.loveseat/Dockerfile`

**Read from:** the default branch, before each Work Item Run starts: never from the Work Item's branch, so a change an Agent proposes takes effect once it is merged.

**Rules:**

- Loveseat builds it on the Run's worker image, which it passes as the build arg `LOVESEAT_WORKER`, so one file serves Claude Code and Codex.
- It must declare `ARG LOVESEAT_WORKER`, and its final stage must start `FROM ${LOVESEAT_WORKER}` (or `FROM $LOVESEAT_WORKER`). Loveseat won't build one whose final stage starts from anything else.
- Switch to `USER root` to install things. Loveseat appends `USER worker`, so the Agent never runs as root.
- Leave `ENTRYPOINT`, `CMD` and `WORKDIR` as they are.
- The build context holds only the file, so `COPY` and `ADD` from the repository don't work.
- Docker's classic builder builds it, so BuildKit features such as `RUN --mount` are out and `TARGETARCH` isn't set: use `dpkg --print-architecture`.
- The image is built once per vendor and reused until the file or the worker image changes. The Run's transcript says whether it was built or reused.
- Runs started by hand, outside a Work Item, use the standard image.

**Without it:** Runs use the standard worker image.

**When it's wrong:** a build that fails, or takes longer than 20 minutes, fails the Run with Docker's error, and its transcript holds the last 200 lines of the build output. A file whose final stage isn't built on `LOVESEAT_WORKER`, or a default branch GitHub can't be read, fails the Run too. Loveseat never falls back to the standard image.

**Example:** .NET, matching the SDK channel to the repository's `global.json`:

```dockerfile
ARG LOVESEAT_WORKER
FROM ${LOVESEAT_WORKER}
USER root
RUN apt-get update && apt-get install -y --no-install-recommends libicu-dev && rm -rf /var/lib/apt/lists/*
RUN curl -fsSL https://dot.net/v1/dotnet-install.sh | bash -s -- --channel 10.0 --install-dir /usr/share/dotnet \
 && ln -s /usr/share/dotnet/dotnet /usr/local/bin/dotnet
USER worker
```

## Personas

A Persona is a named area of expertise with its own instructions, brought into a Work Item's Flow by a `persona:<slug>` [label](#labels). In Spec, Implement, Integrate and Showcase it shapes the Phase's Agent: the brief gains the Persona's instructions, and the Persona's Level, if it has one, replaces the Agent's. In Plan and Review it joins the Panel as one more Agent. A repository adds its own Personas, or replaces a Built-in one.

**Path:** `.loveseat/personas/<slug>.md`

**Read from:** the default branch, as each Phase starts.

**Rules:**

- The slug, the file name without `.md`, uses lowercase letters, digits and `-`.
- The file is at most 8 KB and starts with YAML frontmatter, which holds only these keys:
  - `name`: up to 40 letters, digits, spaces and `-`, `/` or `&`, and not the name of one of the Flow's Agents, such as Builder.
  - `phases`: one or more of `spec`, `plan`, `implement`, `review`, `integrate` and `showcase`.
  - `level`: `easy`, `medium` or `hard`; optional.
- The text before the first `## ` heading goes into every brief that uses the Persona. A `## <Phase name>` section, such as `## Review`, goes only into that Phase's brief, and must be for one of the Phases the file lists.
- A file with a Built-in Persona's slug replaces it. The Built-in Personas are `accessibility-specialist`, `backend-engineer`, `performance-engineer`, `qa-tester`, `security-engineer`, `tech-writer`, `ui-designer` and `ux-engineer`.
- At most one Persona applies to a Phase: of those the labels name that apply to it, the first by slug.

**Without it:** the Built-in Personas only.

**When it's wrong:** an invalid file is left out, and the Project page says why. When GitHub can't be read within 10 seconds, the Phase runs with the Built-in Personas and the Report says so.

**Example:** `.loveseat/personas/game-designer.md`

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

How Personas work is in [docs/specs/personas.md](https://github.com/Couchworks/Loveseat/blob/main/docs/specs/personas.md).

## Skills

An issue can run one of the repository's own skills instead of a designed change. A skill is an Agent Skill: a folder holding `SKILL.md`, whose frontmatter gives its name and description and whose text says what to do, plus any scripts it names.

**Path:** `.agents/skills/<slug>/SKILL.md` or `.claude/skills/<slug>/SKILL.md`. When both hold the slug, `.agents/skills` wins.

**Read from:** the default branch, as Implement starts. Retry reads it again.

**Rules:**

- The slug, the folder's name, uses lowercase letters, digits and `-`. Label the issue `skill:<slug>` together with the Project's label when it is created, and its description becomes the skill's input.
- The frontmatter has `name`, 64 characters at most, and `description`, 1024 at most. Other keys, such as `allowed-tools` or `license`, are allowed and ignored.
- Triage, Spec and Plan are skipped, and Implement runs one Skill Runner, which follows the `SKILL.md`, so it works the same on Claude Code and Codex.
- A skill that changes the repository opens a pull request, and the Work Item goes through Review, Integrate, Showcase and Validate like any change.
- A skill that changes nothing puts what it produced in its Contribution: Review, Integrate and Showcase are skipped, and Accept ends the Work Item done without merging.

**Without it:** an issue with a `skill:` label fails Implement.

**When it's wrong:** a missing `skill:` label, two of them, a missing or invalid `SKILL.md` or a GitHub that can't be read fails Implement with what to fix. The Project page lists the repository's skills and any invalid ones.

**Example:** `.agents/skills/release-notes/SKILL.md`

```md
---
name: Release notes
description: Writes the release notes for the version the issue names, from the merged pull requests since the last tag.
---

List the pull requests merged since the last tag with `gh pr list --state merged --search "merged:>=<tag date>"`,
group them by their Conventional Commit type and add the notes to `CHANGELOG.md` under the new version.
```

How skills run is in [docs/specs/skills.md](https://github.com/Couchworks/Loveseat/blob/main/docs/specs/skills.md).

## Private files

Some repositories can't hold everything their Runs need, such as exported art or test recordings that must never be in Git. A Project can keep those as private files on the Loveseat host.

**Path:** `/files` in the Run's container, also in `$LOVESEAT_FILES`. Nothing goes in the repository.

**Read from:** a Docker volume on the Loveseat host, once **Private files** is switched on in the Project's settings. An operator fills it, as [deploy/README.md §8](https://github.com/Couchworks/Loveseat/blob/main/deploy/README.md#8-private-files-optional) describes.

**Rules:**

- Every Work Item Run of the Project mounts it read-only, on Claude Code and Codex alike. Runs started by hand don't get it.
- Agents read and run the files where they are. They never commit them, copy them into the repository's tracked files, upload them as attachments or put them in a Preview.
- The repository's `AGENTS.md` says what is in there.
- When Implement or Integrate finishes, and again before Accept merges, Loveseat checks that no commit on the branch holds an exact copy of one of the files, and fails the Phase or refuses Accept when one does.

**Without it:** there is no `/files`.

**When it's wrong:** when the volume has gone from the host, the Run fails before it starts and names the volume.

**Example:** in `AGENTS.md`:

```md
## Private files

In Loveseat Runs, `$LOVESEAT_FILES` holds the licensed fonts (`fonts/`) and the recorded API responses the
integration tests replay (`fixtures/`). Run `FIXTURES=$LOVESEAT_FILES/fixtures npm run test:integration`.
```

## Merging

Validate waits for a User to Accept the change, which squash-merges the pull request.

**Path:** the check runs and commit statuses of the pull request's head commit.

**Read from:** GitHub, when a User presses Accept.

**Rules:**

- Accept merges when every check passed (`success`, `neutral` or `skipped`, the latest run of each check in each check suite) and every commit status is `success`, or when the repository has no CI at all.
- It merges the head commit it checked, so a push made since is refused.
- It refuses, naming the checks, while one still runs or when one failed, and when GitHub can't be read. The Work Item keeps waiting, and a User can send it back to Implement.
- To merge anyway, merge on GitHub.

**Without it:** a repository with no CI merges on Accept.

**Example:** any CI that reports checks or statuses on the pull request's head, such as a GitHub Actions workflow that runs on `pull_request`.
