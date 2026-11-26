import { cn } from 'cn'

/** Small status or hint line inside a pane. */
export function HintText({
  tone = 'muted',
  className,
  children
}: {
  tone?: 'muted' | 'danger'
  className?: string
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <p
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
