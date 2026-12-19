import { Outlet } from '@tanstack/react-router'
import { TooltipProvider } from '@/components/ui/Tooltip'

export function Root() {
  return (
    <TooltipProvider>
      <Outlet />
    </TooltipProvider>
  )
}
