// Playwright MCP init page: it calls require(path).default({ page }) on every new tab. Adds the Access service token to requests for preview hosts only.
const { readFileSync } = process.getBuiltinModule('node:fs')

const { hostSuffix, clientId, clientSecret } = JSON.parse(
  readFileSync(process.env.LOVESEAT_PREVIEW_ACCESS_FILE ?? '/tmp/loveseat/preview-access.json', 'utf8'),
)

exports.default = async ({ page }) => {
  await page.route(
    (url) => url.hostname.endsWith(hostSuffix),
    (route) =>
      route.continue({
        headers: {
          ...route.request().headers(),
          'cf-access-client-id': clientId,
          'cf-access-client-secret': clientSecret,
        },
      }),
  )
}
