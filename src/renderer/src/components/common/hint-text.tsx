import { cn } from 'cn'

/** Small status or hint line inside a pane. */
export function HintText({
  tone = 'muted',
  id,
  className,
  children
}: {
  tone?: 'muted' | 'danger'
  /** Lets a control point at this hint with aria-describedby. */
  id?: string
  className?: string
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <p
      id={id}
      className={cn(
        'p-2 text-xs',
        tone === 'danger' ? 'text-destructive' : 'text-muted-foreground',
        className
      )}
    >
      {children}
    </p>
  )
}
