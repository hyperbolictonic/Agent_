import { corePlugin } from './builtin'
import { moduleRegistry } from './registry'

moduleRegistry.register(corePlugin)

export { moduleRegistry } from './registry'
export type { ModuleDefinition, PluginDefinition } from './types'
