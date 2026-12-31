import type { IssueLink } from './client.ts'

export const sameRepo = (a: string, b: string) => a.toLowerCase() === b.toLowerCase()

export const sameIssue = (a: IssueLink, b: IssueLink) => sameRepo(a.repo, b.repo) && a.number === b.number

/** `repository_url` is `…/repos/{owner}/{repo}`, and unlike `repository` always on an Issue. */
export function linkOf({ number, repository_url }: { number: number; repository_url: string }): IssueLink {
  const [owner, name] = new URL(repository_url).pathname.split('/').slice(-2)
  return { repo: `${owner}/${name}`, number }
}

export const linkText = (link: IssueLink, homeRepo: string) =>
  sameRepo(link.repo, homeRepo) ? `#${link.number}` : `${link.repo}#${link.number}`
