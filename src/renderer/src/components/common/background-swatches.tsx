import { PaletteIcon } from 'lucide-react'
import { cn } from 'cn'
import { label } from '../../../../shared/labels'
import { AGENT_BACKGROUND_COLORS } from '@/lib/agent-icons'

/** Swatches for transparent, preset, and custom avatar backgrounds. */
export function BackgroundSwatches({
  value,
  onChange
}: {
  value: string | null
  onChange: (value: string | null) => void
}): React.JSX.Element {
  const ring = (selected: boolean): string | undefined =>
    selected ? 'ring-2 ring-ring ring-offset-2 ring-offset-background' : undefined

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        aria-label={label('agentAvatar.none')}
        aria-pressed={value === null}
        onClick={() => onChange(null)}
        className={cn('size-7 rounded-full border border-border', ring(value === null))}
        style={{
          backgroundImage: 'repeating-conic-gradient(#d4d4d8 0% 25%, #fafafa 0% 50%)',
          backgroundSize: '8px 8px'
        }}
      />
      {AGENT_BACKGROUND_COLORS.map((color) => (
        <button
          key={color}
          type="button"
          aria-label={label('agentAvatar.useColor', { color })}
          aria-pressed={value === color}
          onClick={() => onChange(color)}
          className={cn('size-7 rounded-full border border-border', ring(value === color))}
          style={{ backgroundColor: color }}
        />
      ))}
      <label className="relative inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-full border border-border">
        <input
          type="color"
          aria-label={label('agentAvatar.custom')}
          value={value ?? '#ffffff'}
          onChange={(event) => onChange(event.target.value)}
          className="size-6 cursor-pointer appearance-none rounded-full border-0 bg-transparent p-0 [&::-webkit-color-swatch-wrapper]:p-0 [&::-webkit-color-swatch]:rounded-full [&::-webkit-color-swatch]:border-0"
        />
        <PaletteIcon className="pointer-events-none absolute size-3.5 text-foreground mix-blend-difference" />
      </label>
    </div>
  )
}
