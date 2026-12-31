import type { ProjectPreviews } from '@loveseat/shared'

type PreviewsHintProps = { id: string; previews: ProjectPreviews; privateAttachments: boolean; knownPublic: boolean }

export function PreviewsHint({ id, previews, privateAttachments, knownPublic }: PreviewsHintProps) {
  return (
    <div id={id} className="grid gap-1 text-xs">
      <p className="text-muted-foreground">How the Showcaser sees the change running.</p>
      {previews === 'captures' && (
        <p className="text-muted-foreground">
          The repository declares its command in <code>.loveseat/captures.json</code>, and its AGENTS.md says which
          arguments it takes.
        </p>
      )}
      {previews === 'captures' && !privateAttachments && !knownPublic && (
        <p className="text-destructive">This Project&apos;s captures will be public, at addresses anyone can guess.</p>
      )}
    </div>
  )
}
