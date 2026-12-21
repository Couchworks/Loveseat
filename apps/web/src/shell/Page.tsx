import { useEffect, type ReactNode } from 'react'
import { SidebarTrigger } from '@/components/ui/Sidebar'
import { Breadcrumbs, type Crumb } from './Breadcrumbs'
import { SampleMarker } from './SampleMarker'

export function Page({
  title,
  crumbs = [],
  actions,
  children,
}: {
  title: string
  crumbs?: Crumb[]
  actions?: ReactNode
  children: ReactNode
}) {
  useEffect(() => {
    document.title = import.meta.env.MODE === 'sample' ? `${title} · Loveseat preview` : `${title} · Loveseat`
  }, [title])

  return (
    <>
      <header className="bg-background/90 sticky top-0 z-10 flex h-12 shrink-0 items-center gap-2 border-b px-4 backdrop-blur">
        <SidebarTrigger className="-ml-1" aria-label="Show or hide the navigation" />
        <span aria-hidden className="bg-border mr-1 h-4 w-px" />
        <Breadcrumbs crumbs={[...crumbs, { label: title }]} />
        {import.meta.env.MODE === 'sample' && <SampleMarker className="ml-auto" />}
        {actions && (
          <div className={`flex shrink-0 items-center gap-2 ${import.meta.env.MODE === 'sample' ? '' : 'ml-auto'}`}>
            {actions}
          </div>
        )}
      </header>
      <div className="mx-auto flex w-full max-w-6xl min-w-0 flex-col gap-6 p-4 md:p-6">
        <h1 tabIndex={-1} className="font-heading text-xl font-medium outline-none md:text-2xl">
          {title}
        </h1>
        {children}
      </div>
    </>
  )
}
