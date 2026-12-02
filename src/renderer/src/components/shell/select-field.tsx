/** One option in a compact select control. */
export interface SelectOption {
  value: string
  label: string
  group?: string
}

/** Render a compact native select used by the session controls. */
export function SelectField({
  label,
  value,
  options,
  maxWidth = 'max-w-48',
  disabled,
  placeholder,
  onChange
}: {
  label: string
  value: string
  options: SelectOption[]
  maxWidth?: string
  disabled?: boolean
  placeholder?: string
  onChange: (value: string) => void
}): React.JSX.Element {
  const groups = new Map<string, SelectOption[]>()
  for (const option of options) {
    const key = option.group ?? ''
    const list = groups.get(key) ?? []
    list.push(option)
    groups.set(key, list)
  }

  return (
    <select
      aria-label={label}
      className={`h-7 ${maxWidth} rounded-md border border-input bg-transparent px-2 text-xs outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50`}
      value={value}
      disabled={disabled}
      onChange={(event) => onChange(event.target.value)}
    >
      {value ? null : (
        <option value="" disabled>
          {placeholder ?? label}
        </option>
      )}
      {[...groups].map(([group, items]) =>
        group ? (
          <optgroup key={group} label={group}>
            {items.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </optgroup>
        ) : (
          items.map((item) => (
            <option key={item.value} value={item.value}>
              {item.label}
            </option>
          ))
        )
      )}
    </select>
  )
}
