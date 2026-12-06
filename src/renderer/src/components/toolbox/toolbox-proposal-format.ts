import { label } from '../../../../shared/labels'
import type { ToolProposalKind, ToolVerdict } from '../../../../shared/tool-types'

/** "New tool" or "New version" in words, for a row chip or a detail heading. */
export function kindLabel(kind: ToolProposalKind): string {
  return kind === 'version' ? label('toolbox.proposals.version') : label('toolbox.proposals.new')
}

/** The discovery verdict in words; the UI never relies on colour alone. */
export function verdictLabel(verdict: ToolVerdict): string {
  if (verdict === 'reuse') return label('toolbox.proposals.verdictReuse')
  if (verdict === 'ambiguous') return label('toolbox.proposals.verdictAmbiguous')
  return label('toolbox.proposals.verdictNew')
}

/** A code size in bytes, or one decimal of KiB from 1024 up. */
export function formatCodeSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  return `${(bytes / 1024).toFixed(1)} KiB`
}
