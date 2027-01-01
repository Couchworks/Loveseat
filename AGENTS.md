# Agent guidelines

## Code style

- Code explains itself through clear names. Don't write comments that restate what the code does.
- Comment only what the code can't say: a non-obvious why, a workaround, a constraint from outside.
- Keep it terse. No verbose docblocks, no banner comments, no commented-out code.

## File size

- Keep files small and focused on one responsibility.
- When a file grows or mixes concerns, split it along its logical seams (route, service, schema, component, hook) rather than adding to it.
- Prefer several small modules with clear names over one large file.

## Naming

- Files exporting a React component are PascalCase, named after the component: `Button.tsx`, `RunPage.tsx`.
- All other files are camelCase: `useMobile.ts`, `requireUser.ts`, `queries.ts`.
- Folders are lowercase.
- This applies to shadcn components too: after `shadcn add`, rename the generated kebab-case file and fix its imports.

## Tests

- Test the behaviour that matters: that the system works, not every line. No coverage targets.
- One test per behaviour. No duplicate tests, no testing the same path through different layers.
- Skip tests for trivial code (plain config, type definitions, pass-through wrappers).
- Unit tests sit next to the code they test as `*.test.ts(x)`.
- Tests that span several modules (integration, end-to-end) go in a `tests/` folder in the app.

## Commits

- Use Conventional Commits: `type(scope): summary`, e.g. `feat(manager): add GitHub sign-in`.
- Types: `feat`, `fix`, `refactor`, `test`, `docs`, `build`, `ci`, `chore`. Scope is the app or package (`manager`, `web`, `shared`, `artifacts`, `worker`, `deploy`), or omitted for repo-wide changes.

## Project conventions

- Node 24, pnpm workspaces, TypeScript strict. The manager runs `.ts` directly with Node's type stripping, so use only erasable syntax (no enums, no parameter properties) and import relative files with their `.ts` extension.
- `@loveseat/shared` ships TS source, which both the web app and the manager import, runtime zod schemas included. Validate request bodies in the manager with the shared schemas; don't mirror them.

### Commands

- `pnpm dev`: manager on :3000 and Vite on :5173 (proxies `/api` and `/auth`). `pnpm dev:artifacts`: the artifacts Worker on :8787 with local R2.
- `pnpm build:preview`: the web app with its in-browser sample backend, into `apps/web/dist-sample`, as `.loveseat/preview.json` declares for Showcase. `pnpm --filter @loveseat/web dev:sample`: the same on :5173, with no manager.
- `pnpm build`, `pnpm typecheck`, `pnpm test`, `pnpm lint`, `pnpm format`.
- `pnpm --filter @loveseat/manager db:generate --name <change>`: write a migration after editing `src/db/schema.ts`. Migrations apply at startup.

### Where things go

- `packages/shared/src`: zod schemas and the request/response types both sides use. Add each JSON route to `ApiRoutes`. `flow/personas/` holds the Built-in Personas; `flow/skills/` the skill model and the Skill Runner's Phase.
- `apps/manager/src`: `app.ts` wires routes; `api.ts` holds `/api/*`; `services.ts` builds the executor and intake; `auth/` holds sign-in; `github/` the App client and webhooks; `intake/` what moves a Work Item (brief, Report, Questions); `mcp/` the agent's tools; `personas/` a Project's Personas, read from its repository; `skills/` a Project's skills, read from its repository; `db/` holds the Drizzle schema; `drizzle/` holds generated migrations.
- `apps/web/src`: `pages/` one page per file, `shell/` the sidebar layout, `components/ui/` shadcn pieces (copied from Sofa; restyle there, not per page), `lib/` fetch helpers and TanStack Query options, `router.tsx` the route tree. Every request goes through `@/lib/transport`, which the sample build swaps out.
- `apps/web/src/sample/`: the Preview build's in-browser backend and sample data (see its README). When your change shows in the web app, make the sample data show it.
- `apps/artifacts`: the Cloudflare Worker that stores Run attachments and serves previews from R2; `wrangler.toml` holds its routes and its `dev` env.
- `worker/`: the Run image, its entrypoint and `loveseat-upload`; `worker/stub/` plays every Phase for free.
- `deploy/`: Dockerfile and compose for the VPS, behind Pangolin.
- `docs/repository.md`: what a Project's repository can declare for Loveseat, served to Agents by the `read_repository_guide` tool. Update it whenever that changes, and run `pnpm schemas` when `packages/shared/src/previewBuild.ts` changes.
