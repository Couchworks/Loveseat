import { EmptyState } from '@/components/EmptyState'

export const setupDocsUrl =
  'https://docs.github.com/en/apps/creating-github-apps/registering-a-github-app/registering-a-github-app'

export function NoGitHubApp() {
  return (
    <EmptyState title="No GitHub App is configured">
      <p className="max-w-md">
        Projects read labelled issues through a GitHub App. Create one as <code>deploy/README.md</code> describes (
        <a href={setupDocsUrl} className="text-foreground underline underline-offset-4">
          GitHub&apos;s guide
        </a>
        ), then set <code>GITHUB_APP_ID</code>, <code>GITHUB_APP_PRIVATE_KEY</code> and{' '}
        <code>GITHUB_WEBHOOK_SECRET</code> and restart the manager.
      </p>
    </EmptyState>
  )
}
