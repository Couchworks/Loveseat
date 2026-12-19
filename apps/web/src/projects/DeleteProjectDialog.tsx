import type { Project } from '@sofa-lite/shared'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { Trash2 } from 'lucide-react'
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

const plural = (count: number, one: string) => `${count} ${one}${count === 1 ? '' : 's'}`

export function DeleteProjectDialog({ project, workItemCount }: { project: Project; workItemCount: number }) {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const deleting = useMutation({
    mutationFn: () => api('DELETE /api/projects/:key', { params: { key: project.key } }),
    onSuccess: async () => {
      queryClient.removeQueries({ queryKey: ['projects', project.key] })
      await queryClient.invalidateQueries({ queryKey: ['projects'] })
      await queryClient.invalidateQueries({ queryKey: ['work-items'] })
      await queryClient.invalidateQueries({ queryKey: ['questions'] })
      await navigate({ to: '/projects' })
    },
  })

  return (
    <Dialog>
      <DialogTrigger render={<Button variant="outline" />}>
        <Trash2 data-icon="inline-start" />
        Delete
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Delete Project {project.key}?</DialogTitle>
          <DialogDescription>This can&apos;t be undone.</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-2 text-sm">
          <p>It deletes from Sofa Lite:</p>
          <ul className="list-disc pl-5">
            <li>
              the Project {project.key}, {project.name}
            </li>
            <li>its {plural(workItemCount, 'Work Item')}, with their Questions and Contributions</li>
          </ul>
          <p className="text-muted-foreground">
            Its Runs stay on the Runs page, with their transcripts. Nothing changes on GitHub: the issues, comments and
            branches in {project.repo} stay.
          </p>
        </div>
        <Problem error={deleting.error} />
        <DialogFooter>
          <DialogClose render={<Button variant="outline" />}>Keep it</DialogClose>
          <Button variant="destructive" disabled={deleting.isPending} onClick={() => deleting.mutate()}>
            Delete {project.key}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
