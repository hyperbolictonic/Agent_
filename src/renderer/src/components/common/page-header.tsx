import { SidebarTrigger } from '@/components/ui/sidebar'
import { Title } from './layout'

/**
 * The fixed page header used by the full-width views: sidebar toggle, title,
 * description, and optional actions on the trailing edge.
 * @primitive Shared page header for the main-column views.
 */
export function PageHeader({
  title,
  description,
  children
}: {
  title: string
  description: string
  /** Actions for the trailing edge, such as a New button. */
  children?: React.ReactNode
}): React.JSX.Element {
  return (
    <header className="flex h-12 shrink-0 items-center border-b border-border/60 px-6">
      <SidebarTrigger className="me-3" />
      <div className="min-w-0 flex-1">
        <Title as="h1" truncate>
          {title}
        </Title>
        <p className="truncate text-[11px] text-muted-foreground">{description}</p>
      </div>
      {children}
    </header>
  )
}
