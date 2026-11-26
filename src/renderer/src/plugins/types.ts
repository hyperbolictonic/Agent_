import type { LucideIcon } from 'lucide-react'
import type { ComponentType } from 'react'
import type { LabelKey } from '../../../shared/labels'

/** A bundled code unit that registers modules. */
export interface PluginDefinition {
  id: string
  apiVersion: 1
  modules: ModuleDefinition[]
}

/** A user-facing feature with metadata and optional contributions. */
export interface ModuleDefinition {
  id: string
  version: string
  icon: LucideIcon
  nameKey: LabelKey
  summaryKey: LabelKey
  detailKey?: LabelKey
  required?: boolean
  defaultEnabled: boolean
  contributes?: ModuleContributions
}

/** The extension points a module can fill. */
export interface ModuleContributions {
  views?: ViewContribution[]
  toolPanels?: ToolPanelContribution[]
  agentPresets?: AgentPreset[]
}

/** A starting set of standing instructions for a new agent. */
export interface AgentPreset {
  id: string
  nameKey: LabelKey
  summaryKey: LabelKey
  instructions: string
}

/** A nav entry and the panel body it renders. */
export interface ViewContribution {
  id: string
  order: number
  component: ComponentType
}

/** A tab in the right-hand tool panel. */
export interface ToolPanelContribution {
  id: string
  order: number
  component: ComponentType
}
