import type { WorkItem } from '@sofa-lite/shared'
import { useQuery } from '@tanstack/react-query'
import { Play } from 'lucide-react'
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
import { projectQuery } from '@/lib/projectQueries'
import { StartRunForm } from './StartRunForm'

export function StartRunDialog({ item, disabled }: { item: WorkItem; disabled: boolean }) {
  const [open, setOpen] = useState(false)
  const project = useQuery(projectQuery(item.projectKey)).data?.project
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button disabled={disabled} />}>
        <Play data-icon="inline-start" />
        Run
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Run {item.key}</DialogTitle>
          <DialogDescription>
            The agent reads the issue, works on branch sofa/{item.key}, and ends by finishing or asking a Question.
          </DialogDescription>
        </DialogHeader>
        {project && (
          <StartRunForm item={item} defaultRunnerId={project.defaultRunnerId} onStarted={() => setOpen(false)} />
        )}
      </DialogContent>
    </Dialog>
  )
}
