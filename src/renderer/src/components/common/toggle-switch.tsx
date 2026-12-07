import { cn } from 'cn'

/** Accessible on/off switch used across settings. */
export function ToggleSwitch({
  checked,
  disabled,
  labelText,
  describedBy,
  ref,
  onChange
}: {
  checked: boolean
  disabled?: boolean
  labelText: string
  /** Ids of the text that explains the current state, e.g. a partial count. */
  describedBy?: string
  /** Lets a caller hand focus back to this switch after a dialog closes. */
  ref?: React.Ref<HTMLButtonElement>
  onChange: () => void
}): React.JSX.Element {
  return (
    <button
      ref={ref}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={labelText}
      aria-describedby={describedBy}
      disabled={disabled}
      onClick={onChange}
      className={cn(
        'relative mt-0.5 inline-flex h-5 w-9 shrink-0 items-center rounded-full outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-40',
        checked ? 'bg-primary' : 'bg-muted'
      )}
    >
      <span
        className={cn(
          'size-4 rounded-full bg-background shadow transition-transform',
          checked ? 'translate-x-4' : 'translate-x-0.5'
        )}
      />
    </button>
  )
}
