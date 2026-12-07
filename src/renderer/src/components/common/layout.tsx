import { cn } from 'cn'

/** The shared body of the layout primitives: one tag, its classes, its children. */
function Box({
  as: Tag,
  id,
  tabIndex,
  className,
  role,
  children
}: {
  as: React.ElementType
  /** Lets a page point an anchor or a focus fallback at this element. */
  id?: string
  /** -1 makes the element a programmatic focus target, never a tab stop. */
  tabIndex?: number
  className: string
  role?: React.AriaRole
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <Tag id={id} tabIndex={tabIndex} className={className} role={role}>
      {children}
    </Tag>
  )
}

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
  as?: 'span' | 'p' | 'div' | 'h1' | 'h2' | 'h3'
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
  return (
    <Box as={Tag} className={cn('flex-1 basis-0 min-w-0', className)}>
      {children}
    </Box>
  )
}

/** A flex child whose long text wraps instead of widening the row. */
export function WrapText({
  as: Tag = 'span',
  role,
  className,
  children
}: {
  as?: 'span' | 'p' | 'div'
  /** Keeps a live region on a wrapping status line. */
  role?: React.AriaRole
  className?: string
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <Box as={Tag} className={cn('min-w-0 break-words', className)} role={role}>
      {children}
    </Box>
  )
}

/** Static gap classes, so a stack never re-spells the same literal at call sites. */
const STACK_GAP = {
  0: 'gap-0',
  1: 'gap-1',
  2: 'gap-2',
  3: 'gap-3',
  4: 'gap-4',
  5: 'gap-5'
} as const

/** Vertical stack; the 12px rhythm is the default. */
export function Stack({
  as: Tag = 'div',
  gap = 3,
  id,
  tabIndex,
  className,
  children
}: {
  as?: 'div' | 'section' | 'ul' | 'header'
  /** Spacing between children, in Tailwind steps. Defaults to 3 (12px). */
  gap?: 0 | 1 | 2 | 3 | 4 | 5
  /** Set on a page column that a focus fallback can land on. */
  id?: string
  /** -1 for a focus fallback container; it stays out of the tab order. */
  tabIndex?: number
  className?: string
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <Box
      as={Tag}
      id={id}
      tabIndex={tabIndex}
      className={cn('flex flex-col', STACK_GAP[gap], className)}
    >
      {children}
    </Box>
  )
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
  return (
    <Stack as={Tag} gap={0} className={cn('h-full min-h-0', className)}>
      {children}
    </Stack>
  )
}

/** Inline group whose children sit side by side, vertically centred. */
export function Row({
  as: Tag = 'div',
  wrap = false,
  className,
  children
}: {
  as?: 'div' | 'span'
  /** Lets the items flow onto a second line. */
  wrap?: boolean
  className?: string
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <Box as={Tag} className={cn('flex items-center gap-2', wrap && 'flex-wrap', className)}>
      {children}
    </Box>
  )
}
