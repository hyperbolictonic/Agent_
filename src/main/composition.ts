import { app } from 'electron'
import { join } from 'node:path'
import type { Bot } from '../shared/types'
import { BotRegistry } from './bots/registry'
import { WorkspaceProvider } from './computer/workspace-provider'
import { createOpenCodeAdapter } from './opencode/adapter'
import type { OpenCodePort } from './opencode/port'
import { OpenCodeSupervisor } from './opencode/supervisor'
import { RoleRegistry } from './roles/registry'
import { SettingsService } from './settings'

/** The wired services that IPC and the supervisor depend on. */
export interface Services {
  registry: BotRegistry
  roles: RoleRegistry
  port: OpenCodePort
  supervisor: OpenCodeSupervisor
  settings: SettingsService
  workspaceFor(bot: Bot): WorkspaceProvider
}

/** Construct the main-process services once at app startup. */
export function createServices(): Services {
  const root = join(app.getPath('userData'), 'bots')
  const registry = new BotRegistry(root)
  const roles = new RoleRegistry(join(app.getPath('userData'), 'roles.json'))
  const port: OpenCodePort = createOpenCodeAdapter()
  const supervisor = new OpenCodeSupervisor(port)
  const settings = new SettingsService(join(app.getPath('userData'), 'settings.json'))
  return {
    registry,
    roles,
    port,
    supervisor,
    settings,
    workspaceFor: (bot) => new WorkspaceProvider(bot.workspace)
  }
}
