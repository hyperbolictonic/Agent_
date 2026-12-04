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
  value,
  options,
  ariaLabel,
  describedBy,
  placeholder,
  onChange,
  size = 'sm',
  className
}: {
  value: T
  options: EnumOption<T>[]
  ariaLabel: string
  /** Ids of hint text that explains the choice. */
  describedBy?: string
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
        size={size}
        className={className}
        aria-label={ariaLabel}
        aria-describedby={describedBy}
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
