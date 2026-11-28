import { cn } from 'cn'
import { FieldLabel } from './field-label'

/** A form control stacked under its field label. */
export function LabeledField({
  label,
  as: Tag = 'div',
  className,
  children
}: {
  label: React.ReactNode
  as?: 'div' | 'label'
  className?: string
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <Tag className={cn('flex flex-col gap-1', className)}>
      <FieldLabel>{label}</FieldLabel>
      {children}
    </Tag>
  )
}
