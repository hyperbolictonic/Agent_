import { appConfig } from '../../../shared/config'
import type { ModuleDefinition, PluginDefinition } from './types'

/** Owns the bundled module definitions; one instance is populated at startup. */
export class ModuleRegistry {
  private readonly modules = new Map<string, ModuleDefinition>()
  private readonly owned = new Map<string, Set<string>>()

  /** Register a bundled plugin, rejecting version and cross-plugin id conflicts. */
  register(plugin: PluginDefinition): void {
    if (plugin.apiVersion !== 1) {
      throw new Error(`plugin "${plugin.id}" targets unsupported apiVersion ${plugin.apiVersion}`)
    }
    // Re-registering a plugin replaces its modules, so hot reload stays clean.
    for (const id of this.owned.get(plugin.id) ?? []) this.modules.delete(id)
    const ids = new Set<string>()
    for (const module of plugin.modules) {
      if (this.modules.has(module.id)) {
        throw new Error(`duplicate module id "${module.id}" from plugin "${plugin.id}"`)
      }
      this.modules.set(module.id, module)
      ids.add(module.id)
    }
    this.owned.set(plugin.id, ids)
  }

  /** Every module in the build, enabled or not. */
  all(): ModuleDefinition[] {
    return [...this.modules.values()]
  }

  /** Look up one module by id. */
  find(id: string): ModuleDefinition | undefined {
    return this.modules.get(id)
  }
}

/** Resolve enablement: required wins, then user settings, build config, default. */
export function isModuleEnabled(
  module: ModuleDefinition,
  overrides: Record<string, boolean>
): boolean {
  if (module.required) return true
  return overrides[module.id] ?? appConfig.modules[module.id] ?? module.defaultEnabled
}

/** The registry populated by the bundled plugins. */
export const moduleRegistry = new ModuleRegistry()
