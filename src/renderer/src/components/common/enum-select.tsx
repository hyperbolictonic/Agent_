import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'

/** A labelled value/label pair for a select control. */
export interface EnumOption<T extends string> {
  value: T
  label: string
}

/** A compact select over a fixed set of string values. */
export function EnumSelect<T extends string>({
  id,
  value,
  options,
  ariaLabel,
  describedBy,
  invalid = false,
  placeholder,
  onChange,
  size = 'sm',
  className
}: {
  /** The trigger's id, so validation can move focus to it. */
  id?: string
  value: T
  options: EnumOption<T>[]
  ariaLabel: string
  /** Ids of hint text that explains the choice. */
  describedBy?: string
  /** Marks the trigger invalid for assistive technology and styling. */
  invalid?: boolean
  /** Shown in the trigger when the value is empty. */
  placeholder?: string
  onChange: (value: T) => void
  size?: 'sm' | 'default'
  className?: string
}): React.JSX.Element {
  const selected = options.find((option) => option.value === value)?.label
  return (
    <Select
      value={value}
      onValueChange={(next) => {
        if (typeof next !== 'string') return
        const option = options.find((item) => item.value === next)
        if (option) onChange(option.value)
      }}
      items={options}
    >
      <SelectTrigger
        id={id}
        size={size}
        className={className}
        aria-label={ariaLabel}
        aria-describedby={describedBy}
        aria-invalid={invalid || undefined}
        title={selected}
      >
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
