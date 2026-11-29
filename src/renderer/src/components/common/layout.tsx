import { cn } from 'cn'

/**
 * One-line title in a row, card, or pane header.
 * `truncate` keeps it from pushing the rest of the row out.
 */
export function Title({
  as: Tag = 'span',
  truncate = false,
  className,
  children
}: {
  as?: 'span' | 'div' | 'h1' | 'h2' | 'h3'
  truncate?: boolean
  className?: string
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <Tag className={cn('text-sm font-medium', truncate && 'truncate', className)}>{children}</Tag>
  )
}

/** Small muted line under a title or beside a row. */
export function MetaText({
  as: Tag = 'span',
  className,
  children
}: {
  as?: 'span' | 'p' | 'div'
  className?: string
  children: React.ReactNode
}): React.JSX.Element {
  return <Tag className={cn('text-xs leading-4 text-muted-foreground', className)}>{children}</Tag>
}

/** Takes the leftover width of a flex row and clips its content. */
export function Grow({
  as: Tag = 'span',
  className,
  children
}: {
  as?: 'span' | 'div'
  className?: string
  children: React.ReactNode
}): React.JSX.Element {
  return <Tag className={cn('flex-1 basis-0 min-w-0', className)}>{children}</Tag>
}

/** Vertical stack with the standard 12px rhythm. */
export function Stack({
  as: Tag = 'div',
  className,
  children
}: {
  as?: 'div' | 'section'
  className?: string
  children: React.ReactNode
}): React.JSX.Element {
  return <Tag className={cn('flex flex-col gap-3', className)}>{children}</Tag>
}

/** Full-height page column whose inner area owns the scrolling. */
export function PageColumn({
  as: Tag = 'div',
  className,
  children
}: {
  as?: 'div' | 'section'
  className?: string
  children: React.ReactNode
}): React.JSX.Element {
  return <Tag className={cn('flex h-full min-h-0 flex-col', className)}>{children}</Tag>
}

/** Inline group whose children sit side by side, vertically centred. */
export function Row({
  className,
  children
}: {
  className?: string
  children: React.ReactNode
}): React.JSX.Element {
  return <div className={cn('flex items-center gap-2', className)}>{children}</div>
}
