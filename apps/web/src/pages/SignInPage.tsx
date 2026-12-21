import { useQuery } from '@tanstack/react-query'
import { Centered } from '@/components/Centered'
import { GitHubMark } from '@/components/GitHubMark'
import { Button } from '@/components/ui/Button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card'
import { configQuery } from '@/lib/queries'

export function SignInPage({ problem }: { problem?: string }) {
  const config = useQuery(configQuery).data
  // The Preview has no manager: reloading the app signs the sample user in again.
  const sample = import.meta.env.MODE === 'sample'

  return (
    <Centered>
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>Sign in to Loveseat</CardTitle>
          <CardDescription>With your GitHub account.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          {problem && (
            <p role="alert" className="text-destructive text-sm">
              {problem}
            </p>
          )}
          {config?.githubLogin === false ? (
            <>
              <Button disabled>
                <GitHubMark />
                Sign in with GitHub
              </Button>
              <p className="text-muted-foreground text-sm">GitHub sign-in is not configured on this manager.</p>
            </>
          ) : (
            <Button nativeButton={false} render={<a href={sample ? '/' : '/auth/github'} />}>
              <GitHubMark />
              Sign in with GitHub
            </Button>
          )}
          {sample && (
            <p className="text-muted-foreground text-sm">
              This Preview runs on sample data. Signing in starts it over as the sample user.
            </p>
          )}
          {config?.devLogin && (
            <Button variant="outline" nativeButton={false} render={<a href="/auth/dev" />}>
              Sign in as the dev user
            </Button>
          )}
        </CardContent>
      </Card>
    </Centered>
  )
}
