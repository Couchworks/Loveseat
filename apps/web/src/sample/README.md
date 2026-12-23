# The sample backend

`vite build --mode sample` (`pnpm build:preview`) swaps `@/lib/transport` for `transport.ts` here. An in-memory store then answers every `/api` request, `/auth/logout` and the Run event streams in the browser. The result is a static site that shows every page with sample data and needs no manager. A reload starts the sample over, signed in as `@sam-sample`. `pnpm --filter @loveseat/web dev:sample` runs it on :5173.

## What shows where

| Key or id          | State                                                                                                                                                                                                                                |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| ACME-1             | Running in Implement, full Track; its Plan has a Panel                                                                                                                                                                               |
| ACME-2             | Waiting for its Spec to be approved                                                                                                                                                                                                  |
| ACME-3             | Waiting for its Plan to be approved, with the three Planners' plans                                                                                                                                                                  |
| ACME-4             | Waiting on an open Question, with an answered one before it                                                                                                                                                                          |
| ACME-5             | Waiting for validation: pull request, Preview, Findings (`fix`, `dismiss`), Review loop 1, a Validation guide, a Showcaser Run with four images (the carousel) and a `.txt`; Accept takes 1.5 s, so _Merging…_ shows                 |
| ACME-6             | Failed in Review: its Runner, Codex (ChatGPT), is signed out                                                                                                                                                                         |
| ACME-7             | Running in Implement, split into 3 Parts: Part 1 done, Part 2 running, Part 3 waiting for Part 2, no Integrator yet; its Plan tab shows the Parts                                                                                    |
| ACME-8             | Failed in Implement: its Project's image didn't build from `.loveseat/Dockerfile`; the Builder Run's transcript holds the build output. Other ACME Runs start with "Using the Project's image"; DOCS Runs, with no Dockerfile, don't |
| ACME-9             | Failed in Showcase: its Builder forgot `.loveseat/preview.json`. Retry, or send it back to Implement with a note; ACME-6, failed in Review, offers the same                                                                          |
| DOCS-1             | Done on the small Track, Spec and Plan skipped, pull request merged, CI Preview                                                                                                                                                      |
| DOCS-2             | Closed                                                                                                                                                                                                                               |
| DOCS-3             | Running in Triage on Codex, no Track yet                                                                                                                                                                                             |
| Runners 1 to 4     | Claude on an API key, Claude on a subscription (signed in), Codex on a subscription (signed out), Codex on an API key                                                                                                                |
| Runs               | More than 50, so the Runs page pages; the Work Items' Runs plus 16 started by hand, newest queued and running                                                                                                                        |
| New project dialog | 14 repositories in two installations (acme, northwind), grouped; acme/storefront and acme/docs marked with their Project. Try `bill`, `api`, `north`; pick acme/storefront for the hint                                              |
| acme/legacy-site   | Archived on GitHub, so New project's Repository picker leaves it out and says so                                                                                                                                                     |

Every transcript entry kind shows in a finished Claude Run; a Codex Run shows `Shell` calls.

## Showing your change

When your change shows in the web app, make the sample show it, so the Showcaser builds nothing else:

- Change a Work Item in `seed/workItems/`, or add one there and to `store.ts`. `seed/kit.ts` builds its Phases, Runs, Contributions, Findings, Questions and attachments.
- Put images in `seed/images/` and import them in `seed/assets.ts` with `?no-inline`. Never link to an image elsewhere.
- A new API route needs its answer in `handlers/`: typecheck fails until it has one. A new GET route also fails typecheck until it is in `getAnswers` in `respond.test.ts`, with sample URLs and its shared schema; the test then parses each of those answers.
