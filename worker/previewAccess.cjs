// Playwright MCP init page, loaded with require(): adds the Access service token to requests for preview hosts only.
const { readFileSync } = process.getBuiltinModule('node:fs')

const { hostSuffix, clientId, clientSecret } = JSON.parse(readFileSync('/tmp/loveseat/preview-access.json', 'utf8'))

module.exports = async ({ page }) => {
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
