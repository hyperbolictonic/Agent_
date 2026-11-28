import { PlusIcon } from 'lucide-react'
import { cn } from 'cn'

/** Responsive grid for settings cards. */
export function CardGrid({
  children,
  className
}: {
  children: React.ReactNode
  className?: string
}): React.JSX.Element {
  return (
    <div className={cn('grid gap-3 @lg:grid-cols-2 @2xl:grid-cols-3', className)}>{children}</div>
  )
}

/** Clickable card that opens an item's detail panel. */
export function SettingsCard({
  id,
  onClick,
  className,
  children
}: {
  id?: string
  onClick: () => void
  className?: string
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <button
      id={id}
      type="button"
      onClick={onClick}
      className={cn(
        'group flex min-h-24 w-full items-start gap-3 rounded-xl border border-border bg-card p-4 text-left transition-colors outline-none hover:bg-muted/40 focus-visible:ring-3 focus-visible:ring-ring/50',
        className
      )}
    >
      {children}
    </button>
  )
}

/** Dashed grid card that creates a new item. */
export function AddCard({
  id,
  label,
  onClick
}: {
  id?: string
  label: string
  onClick: () => void
}): React.JSX.Element {
  return (
    <button
      id={id}
      type="button"
      onClick={onClick}
      className="flex min-h-24 w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border text-sm text-muted-foreground transition-colors outline-none hover:bg-muted/40 hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <PlusIcon className="size-5" />
      {label}
    </button>
  )
}
