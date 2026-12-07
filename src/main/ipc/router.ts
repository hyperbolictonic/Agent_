import type { Services } from '../composition'
import { registerAppHandlers } from './handlers/app'
import { registerChatHandlers } from './handlers/chats'
import { registerCredentialHandlers } from './handlers/credentials'
import { registerGitHandlers } from './handlers/git'
import { registerMcpHandlers } from './handlers/mcp'
import { registerPermissionHandlers } from './handlers/permissions'
import { registerProjectHandlers } from './handlers/projects'
import { registerRoleHandlers } from './handlers/roles'
import { registerScheduleHandlers } from './handlers/schedules'
import { registerSessionHandlers } from './handlers/sessions'
import { registerSettingsHandlers } from './handlers/settings'
import { registerTeamHandlers } from './handlers/teams'
import { registerTerminalHandlers } from './handlers/terminal'
import { registerToolHandlers } from './handlers/tools'
import { registerWorkspaceHandlers } from './handlers/workspace'

/** Register every IPC handler group against the main-process services. */
export function registerIpc(services: Services): void {
  registerAppHandlers(services)
  registerChatHandlers(services)
  registerCredentialHandlers(services)
  registerRoleHandlers(services)
  registerScheduleHandlers(services)
  registerTeamHandlers(services)
  registerProjectHandlers(services)
  registerSessionHandlers(services)
  registerPermissionHandlers(services)
  registerWorkspaceHandlers(services)
  registerMcpHandlers(services)
  registerGitHandlers(services)
  registerTerminalHandlers(services)
  registerToolHandlers(services)
  registerSettingsHandlers(services)
}
