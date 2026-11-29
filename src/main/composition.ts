import { app } from 'electron'
import { join } from 'node:path'
import type { Bot } from '../shared/types'
import { BotRegistry } from './bots/registry'
import { ChatRegistry } from './chats/registry'
import { ChatRunner } from './chats/runner'
import { ChatStore } from './chats/store'
import { WorkspaceProvider } from './computer/workspace-provider'
import { createOpenCodeAdapter } from './opencode/adapter'
import type { OpenCodePort } from './opencode/port'
import { OpenCodeSupervisor } from './opencode/supervisor'
import { RoleRegistry } from './roles/registry'
import { SettingsService } from './settings'
import { TeamRegistry } from './teams/registry'

/** The wired services that IPC and the supervisor depend on. */
export interface Services {
  registry: BotRegistry
  roles: RoleRegistry
  teams: TeamRegistry
  chats: ChatRegistry
  chatRunner: ChatRunner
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
  const teams = new TeamRegistry(join(app.getPath('userData'), 'teams.json'))
  const chats = new ChatRegistry(new ChatStore(join(app.getPath('userData'), 'chats')))
  const port: OpenCodePort = createOpenCodeAdapter()
  const settings = new SettingsService(join(app.getPath('userData'), 'settings.json'))
  const chatRunner = new ChatRunner(registry, chats, roles, settings, port)
  const supervisor = new OpenCodeSupervisor(port)
  return {
    registry,
    roles,
    teams,
    chats,
    chatRunner,
    port,
    supervisor,
    settings,
    workspaceFor: (bot) => new WorkspaceProvider(bot.workspace)
  }
}
