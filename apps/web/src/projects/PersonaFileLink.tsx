export function PersonaFileLink({ repo, file }: { repo: string; file: string }) {
  return (
    <a
      href={`https://github.com/${repo}/blob/HEAD/.loveseat/personas/${encodeURIComponent(file)}`}
      className="font-mono text-xs break-all underline-offset-4 hover:underline"
    >
      {file}
    </a>
  )
}
