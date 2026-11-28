/** Small label used above compact form controls. */
export function FieldLabel({
  as: Tag = 'span',
  children
}: {
  as?: 'span' | 'h3'
  children: React.ReactNode
}): React.JSX.Element {
  return <Tag className="text-xs font-medium text-muted-foreground">{children}</Tag>
}
