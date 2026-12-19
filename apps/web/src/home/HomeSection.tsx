import { Link, type LinkOptions } from '@tanstack/react-router'
import type { ReactNode } from 'react'

export function HomeSection({
  title,
  more,
  children,
}: {
  title: string
  more?: { label: string; link: LinkOptions }
  children: ReactNode
}) {
  const id = `home-${title.toLowerCase().replace(/\W+/g, '-')}`
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-2">
        <h2 id={id} className="font-medium">
          {title}
        </h2>
        {more && (
          <Link {...more.link} className="text-muted-foreground text-sm underline-offset-4 hover:underline">
            {more.label}
          </Link>
        )}
      </div>
      {children}
    </section>
  )
}
