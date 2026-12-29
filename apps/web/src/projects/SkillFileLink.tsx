export function SkillFileLink({ repo, path }: { repo: string; path: string }) {
  return (
    <a
      href={`https://github.com/${repo}/blob/HEAD/${path.split('/').map(encodeURIComponent).join('/')}`}
      className="font-mono text-xs break-all underline-offset-4 hover:underline"
    >
      {path}
    </a>
  )
}
