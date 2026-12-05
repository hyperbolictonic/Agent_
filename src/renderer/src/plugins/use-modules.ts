import { useAppStore } from '@/stores/app-store'
import { isModuleEnabled, moduleRegistry } from './registry'
import type {
  AgentPreset,
  ModuleDefinition,
  ToolPanelContribution,
  ViewContribution
} from './types'

/** A module plus its resolved enablement for this user. */
export interface ResolvedModule {
  module: ModuleDefinition
  enabled: boolean
}

/** A view contribution with the module that owns it. */
export interface ResolvedView extends ViewContribution {
  module: ModuleDefinition
}

/** A tool panel contribution with the module that owns it. */
export interface ResolvedToolPanel extends ToolPanelContribution {
  module: ModuleDefinition
}

/** An agent preset with the module that owns it. */
export interface ResolvedAgentPreset extends AgentPreset {
  module: ModuleDefinition
}

/** Every module in the build, enabled or not. */
export function useModules(): ResolvedModule[] {
  const overrides = useAppStore((state) => state.moduleOverrides)
  return moduleRegistry
    .all()
    .map((module) => ({ module, enabled: isModuleEnabled(module, overrides) }))
}

/** Enabled views in display order. */
export function useEnabledViews(): ResolvedView[] {
  const toolboxShortcut = useAppStore((state) => state.toolboxShortcut)
  return (
    useModules()
      .filter((item) => item.enabled)
      .flatMap((item) =>
        (item.module.contributes?.views ?? []).map((view) => ({ ...view, module: item.module }))
      )
      // The Toolbox lives in Settings; its view is only the optional shortcut.
      .filter((view) => view.id !== 'toolbox' || toolboxShortcut)
      .sort((a, b) => a.order - b.order)
  )
}

/** Enabled tool panels in display order. */
export function useEnabledToolPanels(): ResolvedToolPanel[] {
  return useModules()
    .filter((item) => item.enabled)
    .flatMap((item) =>
      (item.module.contributes?.toolPanels ?? []).map((panel) => ({
        ...panel,
        module: item.module
      }))
    )
    .sort((a, b) => a.order - b.order)
}

/** Agent presets contributed by enabled modules. */
export function useAgentPresets(): ResolvedAgentPreset[] {
  return useModules()
    .filter((item) => item.enabled)
    .flatMap((item) =>
      (item.module.contributes?.agentPresets ?? []).map((preset) => ({
        ...preset,
        module: item.module
      }))
    )
}
