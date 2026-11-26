import { cn } from 'cn'
import { label } from '../../../../shared/labels'
import type { ResolvedAgentPreset } from '@/plugins/use-modules'

function PresetOption({
  name,
  summary,
  selected,
  onSelect
}: {
  name: string
  summary: string
  selected: boolean
  onSelect: () => void
}): React.JSX.Element {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onSelect}
      className={cn(
        'flex flex-col items-start gap-0.5 rounded-md border px-3 py-2 text-left transition-colors',
        selected ? 'border-foreground/40 bg-muted' : 'border-border hover:bg-muted/40'
      )}
    >
      <span className="text-sm font-medium">{name}</span>
      <span className="text-xs text-muted-foreground">{summary}</span>
    </button>
  )
}

/** Preset chooser for the create-agent dialog. */
export function AgentPresetPicker({
  presets,
  selectedID,
  onSelect
}: {
  presets: ResolvedAgentPreset[]
  selectedID: string | null
  onSelect: (id: string | null) => void
}): React.JSX.Element {
  return (
    <div className="flex flex-col gap-2">
      <span className="text-xs font-medium text-muted-foreground">
        {label('agents.create.preset')}
      </span>
      <div
        role="group"
        aria-label={label('agents.create.preset')}
        className="flex max-h-64 flex-col gap-1 overflow-y-auto"
      >
        <PresetOption
          name={label('agents.create.blank')}
          summary={label('agents.create.blankSummary')}
          selected={selectedID === null}
          onSelect={() => onSelect(null)}
        />
        {presets.map((preset) => (
          <PresetOption
            key={preset.id}
            name={label(preset.nameKey)}
            summary={label(preset.summaryKey)}
            selected={selectedID === preset.id}
            onSelect={() => onSelect(preset.id)}
          />
        ))}
      </div>
    </div>
  )
}
