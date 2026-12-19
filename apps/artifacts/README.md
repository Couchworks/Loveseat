# Artifacts Worker

A Cloudflare Worker over one R2 bucket. It keeps what Runs upload and serves branch previews:

| Request                                                    | What it does                                                                                                                                                                                                             |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `PUT /upload/<key>?token=…` (or `Authorization: Bearer …`) | Stores the body under `<key>` if the token allows it: the key or prefix, the expiry, the size (`Content-Length` required) and the content type.                                                                          |
| `GET /runs/<runId>/<name>`                                 | Serves a Run attachment, cached for a year (`immutable`).                                                                                                                                                                |
| `GET https://<branchSlug>--<project>.<PREVIEW_DOMAIN>/…`   | Serves `previews/<project>/<branchSlug>/…`: `index.html` for directories, and for paths without a file the SPA's `index.html`. HTML is cached for 30 seconds, hashed assets for a year, and every response is `noindex`. |

The manager mints the tokens: HMAC-SHA256 over a JSON grant, keyed with `ARTIFACTS_SIGNING_SECRET`, which both sides share (`packages/shared/src/artifacts.ts`). The Worker holds no other state.

## Local dev

```sh
echo 'ARTIFACTS_SIGNING_SECRET=<any string>' >> .env   # the Worker reads the repo's .env
pnpm dev:artifacts                                     # http://localhost:8787, R2 in apps/artifacts/.wrangler/state
```

It runs `wrangler dev --env dev`. The `dev` env has no routes, so wrangler keeps each request's host, and `PREVIEW_DOMAIN` is `localhost`. Point the manager at it in `.env`:

```sh
ARTIFACTS_URL=http://localhost:8787
WORKER_ARTIFACTS_URL=http://host.docker.internal:8787
ARTIFACTS_SIGNING_SECRET=<the same string>
PREVIEW_DOMAIN=localhost
```

- **From the browser:** `*.localhost` resolves to your machine, so the preview of `sofa/WEB-1` in Project `WEB` is http://sofa-web-1--web.localhost:8787.
- **From a worker container:** `localhost` is the container itself. Uploads go to `WORKER_ARTIFACTS_URL`. For the browser in Showcase Runs, the manager passes `SOFA_BROWSER_HOST_RULES='MAP *.localhost host.docker.internal'` when `PREVIEW_DOMAIN=localhost`, and the entrypoint hands it to Chromium as `--host-resolver-rules`, so the same preview URL works inside the container. By hand: `chromium --host-resolver-rules='MAP *.localhost host.docker.internal' http://sofa-web-1--web.localhost:8787`.

`pnpm test` runs the Worker's tests in workerd with `@cloudflare/vitest-plugin`.

## Deploy

You need a Cloudflare account with your domain on it as a zone (its nameservers at Cloudflare). From `apps/artifacts`:

1. Sign in: `pnpm exec wrangler login`.
2. Create the bucket: `pnpm exec wrangler r2 bucket create sofa-lite-artifacts`.
3. In `wrangler.toml`, replace `example.com` with your zone in both routes and in `PREVIEW_DOMAIN`.
4. Add proxied (orange cloud) DNS records so the routes receive traffic: `artifacts` and `*.preview`, each an `AAAA` to `100::` (or any placeholder; the Worker answers).
5. TLS: Universal SSL covers `example.com` and `*.example.com` only, not `*.preview.example.com`. Either order an Advanced Certificate (Advanced Certificate Manager) for `*.preview.example.com`, or set `PREVIEW_DOMAIN` to a zone of its own, such as `example-preview.com` with the route `*.example-preview.com/*`, which Universal SSL covers.
6. Set the secret: `pnpm exec wrangler secret put ARTIFACTS_SIGNING_SECRET` and paste the value from `openssl rand -hex 32`.
7. Deploy: `pnpm --filter @sofa-lite/artifacts deploy`. `pnpm build` only does a dry run.
8. Check: `curl https://artifacts.example.com/` answers `Sofa Lite artifacts`.

Then, in the manager's `deploy/.env`:

```sh
ARTIFACTS_URL=https://artifacts.example.com
ARTIFACTS_SIGNING_SECRET=<the same value>
PREVIEW_DOMAIN=preview.example.com
```

Leave `WORKER_ARTIFACTS_URL` empty: worker containers reach the public URL. Restart the manager; Showcase stops being skipped.
