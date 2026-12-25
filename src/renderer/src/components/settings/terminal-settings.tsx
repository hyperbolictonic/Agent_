import { useState } from 'react'
import { label } from '../../../../shared/labels'
import type { TerminalPalette } from '../../../../shared/settings'
import { EnumSelect, useColourModeTick } from '@/components/common'
import { ansiSwatches } from '@/components/tools/terminal-theme'
import { useAppStore } from '@/stores/app-store'
import { SettingsRow } from './settings-row'
import { SettingsSection } from './settings-section'

/** The eight ANSI colours of one palette, labelled so colour is not the only cue. */
function PalettePreview({ palette }: { palette: TerminalPalette }): React.JSX.Element {
  void useColourModeTick()
  const name =
    palette === 'vivid'
      ? label('settings.general.terminalPaletteVivid')
      : label('settings.general.terminalPalettePastel')
  const previewLabel = label('settings.general.terminalPalettePreview', { palette: name })
  return (
    <div className="flex items-center gap-2">
      <span id="terminal-palette-preview" className="text-xs text-muted-foreground">
        {previewLabel}
      </span>
      <div
        role="group"
        aria-labelledby="terminal-palette-preview"
        className="flex flex-wrap gap-1 bg-background"
      >
        {ansiSwatches(palette).map((color) => (
          <span
            key={color}
            className="size-4 rounded-sm border border-border"
            style={{ backgroundColor: color }}
          />
        ))}
      </div>
    </div>
  )
}

/**
 * Choose the terminal palette and preview it; a failed write is visible.
 * @primitive Terminal colour preference row.
 */
export function TerminalSettings(): React.JSX.Element {
  const palette = useAppStore((state) => state.terminalPalette)
  const setTerminalPalette = useAppStore((state) => state.setTerminalPalette)
  const [saveError, setSaveError] = useState(false)

  const change = async (next: TerminalPalette): Promise<void> => {
    setSaveError(false)
    await setTerminalPalette(next)
    if (useAppStore.getState().terminalPalette !== next) setSaveError(true)
  }

  return (
    <SettingsSection title={label('settings.general.terminal')}>
      <SettingsRow
        title={label('settings.general.terminalColours')}
        detail={label('settings.general.terminalColoursDetail')}
      >
        <EnumSelect
          value={palette}
          size="sm"
          ariaLabel={label('settings.general.terminalColours')}
          options={[
            { value: 'pastel', label: label('settings.general.terminalPalettePastel') },
            { value: 'vivid', label: label('settings.general.terminalPaletteVivid') }
          ]}
          onChange={(next) => void change(next)}
        />
      </SettingsRow>
      <PalettePreview palette={palette} />
      {saveError ? (
        <p role="alert" className="text-xs text-destructive">
          {label('settings.general.terminalPaletteError')}
        </p>
      ) : null}
    </SettingsSection>
  )
}
