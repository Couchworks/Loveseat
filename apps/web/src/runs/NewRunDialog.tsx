import { Play } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/Dialog'
import { NewRunForm } from './NewRunForm'

export function NewRunDialog() {
  return (
    <Dialog>
      <DialogTrigger render={<Button />}>
        <Play data-icon="inline-start" />
        New run
      </DialogTrigger>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>New run</DialogTitle>
          <DialogDescription>
            Claude Code clones the repository into a fresh container, checks out the branch (creating it if new) and
            works on the prompt.
          </DialogDescription>
        </DialogHeader>
        <NewRunForm />
      </DialogContent>
    </Dialog>
  )
}
