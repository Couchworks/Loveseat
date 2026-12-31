import type { Project } from '@loveseat/shared'
import { Pencil } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/Dialog'
import { EditProjectForm } from './EditProjectForm'

export function EditProjectDialog({ project }: { project: Project }) {
  const [open, setOpen] = useState(false)
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant="outline" />}>
        <Pencil data-icon="inline-start" />
        Edit
      </DialogTrigger>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Edit {project.key}</DialogTitle>
          <DialogDescription>
            The key and the repository stay as they are: Work Item keys and their branches are made from them.
          </DialogDescription>
        </DialogHeader>
        <EditProjectForm key={String(open)} project={project} onSaved={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  )
}
