/**
 * One settings preference: a label and detail on the left, its control on the
 * right.
 * @primitive Settings preference row.
 */
export function SettingsRow({
  title,
  detail,
  children
}: {
  title: string
  detail: string
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="grid min-w-0 gap-1">
        <div className="font-medium">{title}</div>
        <p className="text-sm leading-5 text-muted-foreground">{detail}</p>
      </div>
      {children}
    </div>
  )
}
