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
import { AddRunnerForm } from './AddRunnerForm'

export function AddRunnerDialog() {
  const [open, setOpen] = useState(false)
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button />}>
        <Plus data-icon="inline-start" />
        Add Runner
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add a Runner</DialogTitle>
          <DialogDescription>A Runner holds the Claude Code or Codex credentials that Runs use.</DialogDescription>
        </DialogHeader>
        <AddRunnerForm onAdded={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  )
}
