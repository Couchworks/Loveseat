import { Outlet } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar'
import { AppSidebar } from './AppSidebar'

export function AppShell({ children }: { children?: ReactNode }) {
  return (
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset>{children ?? <Outlet />}</SidebarInset>
    </SidebarProvider>
  )
}
