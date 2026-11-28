import { SearchIcon, XIcon } from 'lucide-react'
import { useRef } from 'react'
import { cn } from 'cn'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput
} from '@/components/ui/input-group'

/** Single-line search input with a clear action. */
export function SearchField({
  value,
  onChange,
  labelText,
  clearLabel,
  placeholder,
  className
}: {
  value: string
  onChange: (value: string) => void
  labelText: string
  clearLabel: string
  placeholder?: string
  className?: string
}): React.JSX.Element {
  const input = useRef<HTMLInputElement>(null)

  return (
    <div role="search" className={cn('min-w-0', className)}>
      <InputGroup>
        <InputGroupAddon>
          <SearchIcon />
        </InputGroupAddon>
        <InputGroupInput
          ref={input}
          aria-label={labelText}
          placeholder={placeholder ?? labelText}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== 'Escape' || value === '') return
            event.preventDefault()
            onChange('')
          }}
        />
        {value !== '' ? (
          <InputGroupAddon align="inline-end">
            <InputGroupButton
              size="icon-xs"
              aria-label={clearLabel}
              onClick={() => {
                onChange('')
                input.current?.focus()
              }}
            >
              <XIcon />
            </InputGroupButton>
          </InputGroupAddon>
        ) : null}
      </InputGroup>
    </div>
  )
}
