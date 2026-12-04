import { useId, useState } from 'react'
import { CheckIcon, PaletteIcon } from 'lucide-react'
import { cn } from 'cn'
import { label } from '../../../../shared/labels'
import { isHexColor, normalizeHexColor } from './color-value'

/** The shared transparent swatch: a small checkerboard like the avatar picker's. */
const NONE_BACKGROUND = {
  backgroundImage: 'repeating-conic-gradient(#d4d4d8 0% 25%, #fafafa 0% 50%)',
  backgroundSize: '8px 8px'
} as const

/** Selected swatches ring outward; focus keeps its own outline so both stay readable. */
const SELECTED_RING = 'ring-2 ring-ring ring-offset-2 ring-offset-background'
const FOCUS_RING =
  'focus-visible:[outline:2px_solid_color-mix(in_oklab,var(--foreground)_45%,transparent)] focus-visible:[outline-offset:4px]'
const SWATCH =
  'grid size-7 shrink-0 cursor-pointer place-items-center rounded-full border border-border isolate'

/** The controlled value as it shows in the hex field; legacy tokens leave it empty. */
function displayHex(value: string | null): string {
  return isHexColor(value) ? value.toLowerCase() : ''
}

/**
 * Tab and Shift+Tab inside the picker: step through its controls, then hand off to
 * the surrounding menu's items in DOM order, so the roving-tabindex items stay
 * reachable without the menu closing.
 */
function movePickerFocus(event: React.KeyboardEvent<HTMLDivElement>): boolean {
  const root = event.currentTarget
  const controls = [
    ...root.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled])')
  ]
  const index = controls.indexOf(event.target as HTMLElement)
  if (index < 0) return false
  const step = event.shiftKey ? -1 : 1
  const next = controls[index + step]
  if (next) {
    next.focus({ preventScroll: true })
    return true
  }
  const menu = root.closest('[role="menu"]')
  if (!menu) return false
  const following = Node.DOCUMENT_POSITION_FOLLOWING
  const backwards = step < 0
  const candidates = [...menu.querySelectorAll<HTMLElement>('[role="menuitem"]')].filter((item) =>
    backwards
      ? (item.compareDocumentPosition(root) & following) !== 0
      : (root.compareDocumentPosition(item) & following) !== 0
  )
  const target = backwards ? candidates[candidates.length - 1] : candidates[0]
  if (!target) return false
  target.focus({ preventScroll: true })
  return true
}

/** Keep the host's typeahead and item navigation from eating these keystrokes. */
function keepHostKeystrokes(event: React.SyntheticEvent): void {
  event.stopPropagation()
  event.nativeEvent.stopPropagation()
}

/** The transparent and preset swatches; selection rings and checks the chosen one. */
function PresetSwatches({
  value,
  onChange,
  presets,
  allowNone,
  disabled
}: {
  value: string | null
  onChange: (value: string | null) => void
  presets: readonly string[]
  allowNone: boolean
  disabled: boolean
}): React.JSX.Element {
  return (
    <div role="group" aria-label={label('colorPicker.presets')} className="flex flex-wrap gap-2">
      {allowNone ? (
        <button
          type="button"
          disabled={disabled}
          aria-label={label('agentAvatar.none')}
          aria-pressed={value === null}
          onClick={() => onChange(null)}
          style={NONE_BACKGROUND}
          className={cn(SWATCH, FOCUS_RING, value === null && SELECTED_RING)}
        >
          {value === null ? (
            <CheckIcon
              aria-hidden="true"
              className="size-3.5 text-foreground mix-blend-difference"
              strokeWidth={3}
            />
          ) : null}
        </button>
      ) : null}
      {presets.map((color) => {
        const selected = value !== null && color.toLowerCase() === value.toLowerCase()
        return (
          <button
            key={color}
            type="button"
            disabled={disabled}
            aria-label={label('colorPicker.useColor', { color })}
            aria-pressed={selected}
            onClick={() => onChange(color)}
            style={{ backgroundColor: color }}
            className={cn(SWATCH, FOCUS_RING, selected && SELECTED_RING)}
          >
            {selected ? (
              <CheckIcon
                aria-hidden="true"
                className="size-3.5 text-white mix-blend-difference"
                strokeWidth={3}
              />
            ) : null}
          </button>
        )
      })}
    </div>
  )
}

/** The native colour control, styled as a circular swatch like the avatar picker's. */
function CustomControl({
  value,
  onChange,
  disabled
}: {
  value: string | null
  onChange: (value: string) => void
  disabled: boolean
}): React.JSX.Element {
  return (
    <label className="relative inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-full border border-border">
      <input
        type="color"
        disabled={disabled}
        aria-label={label('colorPicker.custom')}
        value={isHexColor(value) ? value.toLowerCase() : '#ffffff'}
        onChange={(event) => {
          const next = normalizeHexColor(event.target.value)
          if (next) onChange(next)
        }}
        className="size-6 cursor-pointer appearance-none rounded-full border-0 bg-transparent p-0 [&::-webkit-color-swatch-wrapper]:p-0 [&::-webkit-color-swatch]:rounded-full [&::-webkit-color-swatch]:border-0"
      />
      <PaletteIcon
        aria-hidden="true"
        className="pointer-events-none absolute size-3.5 text-foreground mix-blend-difference"
      />
    </label>
  )
}

/**
 * The hex field: a local editing draft that commits on Enter or blur, reverts on
 * Escape, and flags invalid input while staying editable.
 */
function HexField({
  value,
  onChange,
  disabled
}: {
  value: string | null
  onChange: (value: string) => void
  disabled: boolean
}): React.JSX.Element {
  const [edit, setEdit] = useState<{ text: string; forValue: string | null } | null>(null)
  const errorID = useId()
  const display = displayHex(value)
  const current = edit !== null && edit.forValue === value
  const shown = current ? edit.text : display
  const invalid = current && shown.trim() !== '' && !isHexColor(shown.trim())

  const commit = (): void => {
    if (!edit || edit.forValue !== value) {
      setEdit(null)
      return
    }
    if (edit.text.trim() === '') {
      setEdit(null)
      return
    }
    const next = normalizeHexColor(edit.text.trim())
    if (!next) return // keep the invalid draft editable and flagged
    onChange(next)
    setEdit(null)
  }

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>): void => {
    if (event.key === 'Tab') return // the picker bridges Tab while the menu stays open
    if (event.key === 'Escape') {
      if (current && edit.text !== display) {
        // Revert the draft first; the next Escape closes the host menu or dialog.
        event.preventDefault()
        keepHostKeystrokes(event)
        setEdit(null)
      }
      return
    }
    if (event.key === 'Enter') {
      event.preventDefault()
      keepHostKeystrokes(event)
      commit()
      return
    }
    keepHostKeystrokes(event)
  }

  return (
    <div className="min-w-0">
      <input
        type="text"
        disabled={disabled}
        value={shown}
        onChange={(event) => {
          setEdit({ text: event.target.value, forValue: value })
        }}
        onBlur={commit}
        onKeyDown={handleKeyDown}
        aria-label={label('colorPicker.hex')}
        aria-invalid={invalid || undefined}
        aria-describedby={invalid ? errorID : undefined}
        spellCheck={false}
        className={cn(
          'h-7 min-w-0 w-24 rounded-sm border border-input bg-background px-2 text-xs outline-none',
          invalid && 'border-destructive',
          FOCUS_RING
        )}
      />
      {invalid ? (
        <p id={errorID} className="text-xs text-destructive">
          {label('colorPicker.invalidHex')}
        </p>
      ) : null}
    </div>
  )
}

/**
 * A controlled colour picker: preset swatches, an optional transparent swatch and a
 * custom row with the native colour control and a validated hex field. Selection
 * rings and checks the chosen swatch. Embedded in menus and dialogs it keeps the
 * host's typeahead and item navigation off its keystrokes, and Escape reverts an
 * edited draft before closing the host.
 * @affordance color.picker - Choose a colour from preset swatches or a hex value.
 * @primitive Shared colour control embedded in the group menu and avatar picker; those parts own the surfaces.
 */
export function ColorPicker({
  value,
  onChange,
  presets,
  allowNone = false,
  disabled = false,
  ariaLabel
}: {
  value: string | null
  onChange: (value: string | null) => void
  presets: readonly string[]
  allowNone?: boolean
  disabled?: boolean
  ariaLabel: string
}): React.JSX.Element {
  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>): void => {
    if (event.key === 'Tab') {
      if (movePickerFocus(event)) {
        event.preventDefault()
        keepHostKeystrokes(event)
      }
      return
    }
    if (event.key === 'Escape') return // close the host menu or dialog normally
    keepHostKeystrokes(event)
  }

  return (
    <div
      role="group"
      aria-label={ariaLabel}
      onKeyDown={handleKeyDown}
      className={cn('flex flex-col gap-2', disabled && 'pointer-events-none opacity-50')}
    >
      {presets.length > 0 || allowNone ? (
        <PresetSwatches
          value={value}
          onChange={onChange}
          presets={presets}
          allowNone={allowNone}
          disabled={disabled}
        />
      ) : null}
      <div className="flex items-center gap-1.5">
        <CustomControl value={value} onChange={onChange} disabled={disabled} />
        <HexField value={value} onChange={onChange} disabled={disabled} />
      </div>
    </div>
  )
}
