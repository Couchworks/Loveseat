import type { Project } from '@loveseat/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Trash2 } from 'lucide-react'
import { useState } from 'react'
import { CheckboxField } from '@/components/CheckboxField'
import { Problem } from '@/components/Problem'
import { Button } from '@/components/ui/Button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/Dialog'
import { api } from '@/lib/api'
import { countOf, sizeOf } from '@/lib/format'
import { projectWorkItemsQuery } from '@/lib/workItemQueries'

const plural = (count: number, one: string) => `${count} ${one}${count === 1 ? '' : 's'}`

export function DeleteProjectDialog({
  project,
  compact = false,
  onDeleted,
}: {
  project: Project
  compact?: boolean
  onDeleted?: () => unknown
}) {
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [deleteFiles, setDeleteFiles] = useState(false)
  const { files } = project
  const workItemCount = useQuery({ ...projectWorkItemsQuery(project.key), enabled: open }).data?.workItems.length
  const deleting = useMutation({
    mutationFn: () =>
      api('DELETE /api/projects/:key', {
        params: { key: project.key },
        query: deleteFiles ? { deleteFiles: '1' } : undefined,
      }),
    onSuccess: async () => {
      setOpen(false)
      await onDeleted?.()
      queryClient.removeQueries({ queryKey: ['projects', project.key] })
      queryClient.removeQueries({ queryKey: projectWorkItemsQuery(project.key).queryKey })
      await Promise.all(
        ['projects', 'work-items', 'inbox', 'questions', 'runs'].map((key) =>
          queryClient.invalidateQueries({ queryKey: [key] }),
        ),
      )
      // The trigger may have gone with its row, or the page changed, so focus would fall to <body>.
      document.querySelector<HTMLElement>('h1')?.focus()
    },
  })

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) {
          deleting.reset()
          setDeleteFiles(false)
        }
        setOpen(next)
      }}
    >
      {compact ? (
        <DialogTrigger render={<Button variant="ghost" size="icon-sm" aria-label={`Delete Project ${project.key}`} />}>
          <Trash2 />
        </DialogTrigger>
      ) : (
        <DialogTrigger render={<Button variant="outline" />}>
          <Trash2 data-icon="inline-start" />
          Delete
        </DialogTrigger>
      )}
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Delete Project {project.key}?</DialogTitle>
          <DialogDescription>This can&apos;t be undone.</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-2 text-sm">
          <p>It deletes from Loveseat:</p>
          <ul className="list-disc pl-5">
            <li>
              the Project {project.key}, {project.name}
            </li>
            <li>
              its {workItemCount === undefined ? 'Work Items' : plural(workItemCount, 'Work Item')}, with their
              Questions and Contributions
            </li>
            {files && (
              <li>
                the private files volume <code className="text-xs">{files.volume}</code> on the Loveseat host
                {files.list && files.list.count > 0 && (
                  <>
                    {' '}
                    ({countOf(files.list.count)} {files.list.count === 1 ? 'file' : 'files'},{' '}
                    {sizeOf(files.list.totalBytes)})
                  </>
                )}
              </li>
            )}
          </ul>
          <p className="text-muted-foreground">
            Its Runs stay on the Runs page, with their transcripts. Nothing changes on GitHub: the issues, comments and
            branches in {project.repo} stay.
          </p>
        </div>
        {files && (
          <CheckboxField
            id={`delete-${project.key}-files`}
            label={
              <>
                Also delete the private files in <code className="text-xs">{files.volume}</code>
              </>
            }
            checked={deleteFiles}
            onCheckedChange={setDeleteFiles}
            hint="They may be the only copy on this host."
          />
        )}
        <Problem error={deleting.error} />
        <DialogFooter>
          <DialogClose render={<Button variant="outline" />}>Keep it</DialogClose>
          <Button
            variant="destructive"
            disabled={deleting.isPending || (files !== null && !deleteFiles)}
            onClick={() => deleting.mutate()}
          >
            Delete {project.key}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
