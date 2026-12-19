import { Link } from '@tanstack/react-router'
import { Bot, FolderKanban, House, Inbox, ListChecks, Play } from 'lucide-react'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from '@/components/ui/Sidebar'
import { UserMenu } from './UserMenu'

const pages = [
  { to: '/', label: 'Home', icon: House, exact: true },
  { to: '/inbox', label: 'Inbox', icon: Inbox },
  { to: '/work-items', label: 'Work Items', icon: ListChecks },
  { to: '/runs', label: 'Runs', icon: Play },
  { to: '/projects', label: 'Projects', icon: FolderKanban },
  { to: '/runners', label: 'Runners', icon: Bot },
] as const

export function AppSidebar() {
  const { setOpenMobile } = useSidebar()
  const close = () => setOpenMobile(false)

  return (
    <Sidebar>
      <nav aria-label="Sofa Lite" className="contents">
        <SidebarHeader>
          <span className="flex items-center gap-2 px-2 py-1 font-medium">
            <span
              aria-hidden
              className="bg-primary text-primary-foreground grid size-6 place-items-center rounded-md text-xs font-bold"
            >
              S
            </span>
            Sofa Lite
          </span>
        </SidebarHeader>
        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupContent>
              <SidebarMenu>
                {pages.map((page) => (
                  <SidebarMenuItem key={page.to}>
                    <SidebarMenuButton
                      render={
                        <Link
                          to={page.to}
                          onClick={close}
                          activeOptions={{ exact: 'exact' in page }}
                          activeProps={{ 'data-active': true, 'aria-current': 'page' }}
                        />
                      }
                    >
                      <page.icon />
                      <span>{page.label}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>
        <SidebarFooter>
          <UserMenu />
        </SidebarFooter>
      </nav>
    </Sidebar>
  )
}
