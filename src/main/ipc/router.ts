import type { Services } from '../composition'
import { registerAppHandlers } from './handlers/app'
import { registerChatHandlers } from './handlers/chats'
import { registerPermissionHandlers } from './handlers/permissions'
import { registerRoleHandlers } from './handlers/roles'
import { registerSessionHandlers } from './handlers/sessions'
import { registerSettingsHandlers } from './handlers/settings'
import { registerTeamHandlers } from './handlers/teams'
import { registerWorkspaceHandlers } from './handlers/workspace'

/** Register every IPC handler group against the main-process services. */
export function registerIpc(services: Services): void {
  registerAppHandlers(services)
  registerChatHandlers(services)
  registerRoleHandlers(services)
  registerTeamHandlers(services)
  registerSessionHandlers(services)
  registerPermissionHandlers(services)
  registerWorkspaceHandlers(services)
  registerSettingsHandlers(services)
}
