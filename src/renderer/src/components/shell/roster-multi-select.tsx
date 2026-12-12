import { XIcon } from 'lucide-react'
import { label } from '../../../../shared/labels'
import { Button } from '@/components/ui/button'
import { EnumSelect, HintText, LabeledField, Stack } from '@/components/common'

/** One attachable entry in a compact roster picker. */
export interface RosterOption {
  id: string
  name: string
}

/**
 * When to use: attach a handful of named agents or teams to a record — an add
 * dropdown, one removable row per entry, and optional detail under the list.
 * @primitive Compact add-dropdown and removable rows for a short roster.
 */
export function RosterMultiSelect({
  label: heading,
  addLabel,
  clearLabel,
  emptyHint,
  options,
  applied,
  onAdd,
  onRemove,
  onClear,
  children
}: {
  /** Heading above the dropdown. */
  label: string
  addLabel: string
  clearLabel: string
  /** Shown in place of the list while nothing is attached. */
  emptyHint: string
  options: RosterOption[]
  applied: RosterOption[]
  onAdd: (id: string) => void
  onRemove: (id: string) => void
  onClear: () => void
  /** Detail for the attached entries, such as their combined brief. */
  children?: React.ReactNode
}): React.JSX.Element {
  const available = options.filter((item) => !applied.some((entry) => entry.id === item.id))

  return (
    <Stack className="gap-2">
      <LabeledField label={heading}>
        <EnumSelect
          value=""
          options={[
            { value: '', label: addLabel },
            ...available.map((item) => ({ value: item.id, label: item.name }))
          ]}
          ariaLabel={heading}
          onChange={(value) => {
            if (value) onAdd(value)
          }}
          className="w-full"
        />
      </LabeledField>

      {applied.length > 0 ? (
        <>
          <ul className="flex flex-col gap-1">
            {applied.map((item) => (
              <li
                key={item.id}
                className="flex items-center gap-2 rounded-md border border-border px-2 py-1"
              >
                <span className="min-w-0 flex-1 truncate text-sm">{item.name}</span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={label('common.removeNamed', { name: item.name })}
                  onClick={() => onRemove(item.id)}
                >
                  <XIcon className="size-4" />
                </Button>
              </li>
            ))}
          </ul>
          {children}
          <Button
            type="button"
            variant="link"
            size="xs"
            className="h-auto justify-start px-0"
            onClick={onClear}
          >
            {clearLabel}
          </Button>
        </>
      ) : (
        <HintText className="p-0">{emptyHint}</HintText>
      )}
    </Stack>
  )
}
