import { expect, it } from 'vitest'
import { fakeGitHub } from '../github/fake.ts'
import { exactCopyFinder } from './exactCopies.ts'

const repo = { installationId: 42, repo: 'octo-org/game' }
const branch = 'loveseat/GAME-1'
const hero = { path: 'art/hero.png', blobSha: 'hero-blob' }
const logo = { path: 'art/logo.png', blobSha: 'logo-blob' }

function setUp(commits: Record<string, string>[], onDefault: Record<string, string> = { 'README.md': 'readme' }) {
  const github = fakeGitHub()
  const defaultTree = github.putTree(onDefault)
  github.branches.set(`${repo.repo}:${branch}`, {
    defaultTree,
    commits: commits.map((files, at) => ({ sha: `commit-${at + 1}`.padEnd(40, '0'), tree: github.putTree(files) })),
  })
  return github
}

it('finds a private file in a commit a later commit removed it from', async () => {
  const github = setUp([{ 'README.md': 'readme', 'assets/hero.png': 'hero-blob' }, { 'README.md': 'readme' }])

  expect(await exactCopyFinder(github.client, repo, [hero, logo])(branch)).toEqual([
    { privatePath: 'art/hero.png', branch, commit: 'commit-1'.padEnd(40, '0'), path: 'assets/hero.png' },
  ])
})

it('leaves out a blob the default branch has too', async () => {
  const github = setUp([{ 'README.md': 'readme', 'logo.png': 'logo-blob' }], {
    'README.md': 'readme',
    'logo.png': 'logo-blob',
  })

  expect(await exactCopyFinder(github.client, repo, [logo])(branch)).toEqual([])
})

it('walks the subtrees of a tree GitHub listed truncated', async () => {
  const github = setUp([{ 'game/levels/one/hero.png': 'hero-blob', 'game/main.gd': 'main' }])
  const tree = github.branches.get(`${repo.repo}:${branch}`)
  if (tree instanceof Error || !tree) throw new Error('no branch')
  github.truncatedTrees.add(tree.commits[0].tree)

  expect(await exactCopyFinder(github.client, repo, [hero])(branch)).toMatchObject([
    { privatePath: 'art/hero.png', path: 'game/levels/one/hero.png' },
  ])
})
