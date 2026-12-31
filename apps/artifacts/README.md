# Artifacts Worker

A Cloudflare Worker over one R2 bucket. It keeps what Runs upload and serves branch previews:

| Request                                                                      | What it does                                                                                                                                                                                                                        |
| ---------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `PUT /upload/<key>?token=…` (or `Authorization: Bearer …`)                   | Stores the body under `<key>` if the token allows it: the key or prefix, the expiry, the size (`Content-Length` required) and the content type.                                                                                     |
| `GET /runs/<runId>/<name>`                                                   | Serves a Run attachment to anyone, cached for a year (`immutable`). Takes one `Range` (`206`, or `416` outside the file) and `If-None-Match`.                                                                                       |
| `GET /private/runs/<runId>/<name>` with `Authorization: Bearer <read token>` | Serves a private Project's attachment, only with a read token for exactly that key: `401` without one, `403` for any other token, `cache-control: private, no-store`. Ranges as above. The manager reads these for signed-in Users. |
| `GET https://<branchSlug>--<project><PREVIEW_HOST_SUFFIX>/…`                 | Serves `previews/<project>/<branchSlug>/…`: `index.html` for directories, and for paths without a file the SPA's `index.html`. HTML is cached for 30 seconds, hashed assets for a year, and every response is `noindex`.            |

The manager mints the tokens: HMAC-SHA256 over a JSON grant, keyed with `ARTIFACTS_SIGNING_SECRET`, which both sides share (`packages/shared/src/artifacts.ts`). Upload and read tokens are signed over different text, so neither works as the other. The Worker holds no other state.

## Local dev

```sh
echo 'ARTIFACTS_SIGNING_SECRET=<any string>' >> .env   # the Worker reads the repo's .env
pnpm dev:artifacts                                     # http://localhost:8787, R2 in apps/artifacts/.wrangler/state
```

It runs `wrangler dev --env dev`. The `dev` env has no routes, so wrangler keeps each request's host, and `PREVIEW_HOST_SUFFIX` is `.localhost`. Point the manager at it in `.env`:

```sh
ARTIFACTS_URL=http://localhost:8787
WORKER_ARTIFACTS_URL=http://host.docker.internal:8787
ARTIFACTS_SIGNING_SECRET=<the same string>
PREVIEW_HOST_SUFFIX=.localhost
```

- **From the browser:** `*.localhost` resolves to your machine, so the preview of `loveseat/WEB-1` in Project `WEB` is http://loveseat-web-1--web.localhost:8787.
- **From a worker container:** `localhost` is the container itself. Uploads go to `WORKER_ARTIFACTS_URL`. For the browser in Showcase Runs, the manager passes `LOVESEAT_BROWSER_HOST_RULES='MAP *.localhost host.docker.internal'` when `PREVIEW_HOST_SUFFIX=.localhost`, and the entrypoint hands it to Chromium as `--host-resolver-rules`, so the same preview URL works inside the container. By hand: `chromium --host-resolver-rules='MAP *.localhost host.docker.internal' http://loveseat-web-1--web.localhost:8787`.

`pnpm test` runs the Worker's tests in workerd with `@cloudflare/vitest-plugin`.

## Deploy

On an upgrade, deploy the Worker before the manager: a newer manager may hand out `private/` keys and read tokens that an older Worker answers with 404.

`wrangler.toml` deploys to the `christiaanbloemendaal.nl` zone (Cloudflare Free plan). Universal SSL covers one level of subdomain, so previews sit at `https://<branchSlug>--<project>-preview.christiaanbloemendaal.nl/`. A host on that suffix only ever serves a preview, and one without `--` gets a 404. From `apps/artifacts`:

1. Sign in: `pnpm exec wrangler login`.
2. Create the bucket: `pnpm exec wrangler r2 bucket create loveseat-artifacts`.
3. Artifacts host: `artifacts.christiaanbloemendaal.nl` is a Workers Custom Domain, so the deploy creates its DNS record and certificate.
4. Previews: on `christiaanbloemendaal.nl`, add a proxied (orange cloud) DNS record `*`, `AAAA` to `100::`, for the route `*-preview.christiaanbloemendaal.nl/*`. Explicit records still win over the wildcard.
5. Set the secret: `pnpm exec wrangler secret put ARTIFACTS_SIGNING_SECRET` and paste the value from `openssl rand -hex 32`.
6. Deploy: `pnpm --filter @loveseat/artifacts deploy`. `pnpm build` only does a dry run.
7. Check: `curl https://artifacts.christiaanbloemendaal.nl/` answers `Loveseat artifacts`.

Then, in the manager's `deploy/.env`:

```sh
ARTIFACTS_URL=https://artifacts.christiaanbloemendaal.nl
ARTIFACTS_SIGNING_SECRET=<the same value>
PREVIEW_HOST_SUFFIX=-preview.christiaanbloemendaal.nl
```

Leave `WORKER_ARTIFACTS_URL` empty: worker containers reach the public URL. Restart the manager; Showcase stops being skipped.
