import { label } from '../../../../shared/labels'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { LEAD, type SpeakAsOption } from './speak-as-options'

/** What the trigger shows: who answers next, spelled out in full. */
function triggerText(option: SpeakAsOption): string {
  return option.value === LEAD
    ? label('chat.replyAgent.lead', { name: option.name })
    : label('chat.replyAgent.next', { name: option.name })
}

/**
 * When to use: pick a roster participant to answer the next message, beside the
 * composer's send button. Rendered only when the session offers a choice.
 */
export function SpeakAsSelect({
  options,
  value,
  disabled,
  onChange
}: {
  options: SpeakAsOption[]
  value: string
  disabled: boolean
  onChange: (value: string) => void
}): React.JSX.Element | null {
  const current = options.find((option) => option.value === value) ?? options[0]
  if (!current) return null
  const text = triggerText(current)

  return (
    <Select
      value={current.value}
      disabled={disabled}
      onValueChange={(next) => next && onChange(next)}
    >
      <SelectTrigger
        size="sm"
        aria-label={`${label('chat.replyAgent')}: ${text}`}
        title={text}
        className="h-7 w-24 shrink-0 text-xs *:data-[slot=select-value]:min-w-0 sm:w-36"
      >
        <SelectValue>{() => text}</SelectValue>
      </SelectTrigger>
      <SelectContent align="end" alignItemWithTrigger={false} className="min-w-40">
        <SelectGroup>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.name}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  )
}
