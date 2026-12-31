import type { ProjectFiles } from '@loveseat/shared'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { RefreshCw } from 'lucide-react'
import { Problem } from '@/components/Problem'
import { Button } from '@/components/ui/Button'
import { api } from '@/lib/api'
import { countOf, momentOf, sizeOf } from '@/lib/format'
import { projectQuery, projectsQuery } from '@/lib/projectQueries'

function listSummary({ list }: ProjectFiles) {
  if (!list) return 'Not listed yet. Loveseat lists them the first time it checks a branch, or press Refresh file list.'
  if (list.count === 0) return 'The volume is empty. Fill it with a command above, then press Refresh file list.'
  return `${countOf(list.count)} ${list.count === 1 ? 'file' : 'files'} · ${sizeOf(list.totalBytes)} · listed ${momentOf(list.listedAt)}`
}

export function FilesListView({ projectKey, files }: { projectKey: string; files: ProjectFiles }) {
  const queryClient = useQueryClient()
  const refreshing = useMutation({
    mutationFn: () => api('POST /api/projects/:key/files/refresh', { params: { key: projectKey } }),
    onSuccess: ({ project }) => {
      queryClient.setQueryData(projectQuery(projectKey).queryKey, { project })
      return queryClient.invalidateQueries({ queryKey: projectsQuery.queryKey, exact: true })
    },
  })
  const listing = files.listing || refreshing.isPending
  return (
    <div className="flex flex-col gap-2 border-t pt-3 text-sm">
      <h3 className="font-medium">Exact-copy check</h3>
      <p className="text-muted-foreground">
        When Implement or Integrate finishes, and before Accept merges, Loveseat compares every commit on the branch
        with this list, and stops the Work Item if one holds a private file unchanged.
      </p>
      <p aria-live="polite">{listing ? 'Listing files…' : listSummary(files)}</p>
      {files.listProblem && (
        <p role="alert" className="text-destructive whitespace-pre-line">
          {files.listProblem}
        </p>
      )}
      <Problem error={refreshing.error} />
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <Button
          variant="outline"
          size="sm"
          disabled={listing}
          aria-busy={listing}
          aria-describedby="refresh-files-hint"
          onClick={() => refreshing.mutate()}
        >
          <RefreshCw data-icon="inline-start" className={listing ? 'animate-spin' : undefined} />
          {listing ? 'Listing files…' : 'Refresh file list'}
        </Button>
        <span id="refresh-files-hint" className="text-muted-foreground text-xs">
          Press it after you fill the volume: branches are compared with this list.
        </span>
      </div>
      <p className="text-muted-foreground text-xs">
        It catches files committed unchanged by accident. It doesn&apos;t catch changed copies, screenshots,
        attachments, Previews, Git LFS, or an Agent that means to leak them.
      </p>
    </div>
  )
}
