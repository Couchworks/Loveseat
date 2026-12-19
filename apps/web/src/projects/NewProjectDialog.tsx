import { Plus } from 'lucide-react'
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
import { NewProjectForm } from './NewProjectForm'

export function NewProjectDialog({ disabled }: { disabled: boolean }) {
  const [open, setOpen] = useState(false)
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button disabled={disabled} />}>
        <Plus data-icon="inline-start" />
        New project
      </DialogTrigger>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>New project</DialogTitle>
          <DialogDescription>
            Issues in the repository that get the label become Work Items, keyed by the Project&apos;s key.
          </DialogDescription>
        </DialogHeader>
        <NewProjectForm onCreated={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  )
}
