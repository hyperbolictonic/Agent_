import type { Services } from '../composition'
import { registerAppHandlers } from './handlers/app'
import { registerPermissionHandlers } from './handlers/permissions'
import { registerRoleHandlers } from './handlers/roles'
import { registerSessionHandlers } from './handlers/sessions'
import { registerSettingsHandlers } from './handlers/settings'
import { registerWorkspaceHandlers } from './handlers/workspace'

/** Register every IPC handler group against the main-process services. */
export function registerIpc(services: Services): void {
  registerAppHandlers(services)
  registerRoleHandlers(services)
  registerSessionHandlers(services)
  registerPermissionHandlers(services)
  registerWorkspaceHandlers(services)
  registerSettingsHandlers(services)
}
