import { Outlet } from '@tanstack/react-router'
import { ThemeProvider } from 'next-themes'
import { TooltipProvider } from '@/components/ui/tooltip'
import { themeKey } from './theme'

export function Root() {
  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem storageKey={themeKey} disableTransitionOnChange>
      <TooltipProvider>
        <Outlet />
      </TooltipProvider>
    </ThemeProvider>
  )
}
