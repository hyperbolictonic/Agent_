import { label, type LabelKey } from '../../../../shared/labels'

/** The one row frame shared by a server row and a preset row. */
export const MCP_ROW = 'flex items-start gap-3 p-4'

/** The last preset write, announced inline under the preset rows. */
export interface PresetOutcome {
  kind: 'applied' | 'error'
  name: string
  /** Set when the outcome has its own sentence, e.g. a finished setup. */
  message?: string
}

/** When to use: resolve a preset's label key, which arrives as plain data. */
export function presetLabel(key: string): string {
  return label(key as LabelKey)
}

/** When to use: announce a finished Google Workspace setup where presets report. */
export function googleSuccess(): PresetOutcome {
  return {
    kind: 'applied',
    name: label('settings.mcp.preset.google.name'),
    message: label('settings.mcp.google.success')
  }
}
