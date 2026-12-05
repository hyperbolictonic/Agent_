/** Small label used above compact form controls. */
export function FieldLabel({
  as: Tag = 'span',
  id,
  children
}: {
  as?: 'span' | 'h3'
  /** Lets another element reference the label by id. */
  id?: string
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <Tag id={id} className="text-xs font-medium text-muted-foreground">
      {children}
    </Tag>
  )
}
