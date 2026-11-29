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
import { CardRegistry } from './teams/cards'
import { MissionRegistry } from './teams/missions'
import { TeamRegistry } from './teams/registry'
import { ReportService } from './teams/reports'
import { RoomRunner } from './teams/room-runner'
import { RoomRegistry } from './teams/rooms'
import { TeamRunner } from './teams/runner'
import { TeamStore } from './teams/store'

/** The wired services that IPC and the supervisor depend on. */
export interface Services {
  registry: BotRegistry
  roles: RoleRegistry
  teams: TeamRegistry
  missions: MissionRegistry
  cards: CardRegistry
  rooms: RoomRegistry
  teamRunner: TeamRunner
  roomRunner: RoomRunner
  reports: ReportService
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
  const teamStore = new TeamStore(join(app.getPath('userData'), 'teams'))
  const teams = new TeamRegistry(teamStore)
  const missions = new MissionRegistry(teamStore)
  const cards = new CardRegistry(teamStore)
  const rooms = new RoomRegistry(teamStore)
  const port: OpenCodePort = createOpenCodeAdapter()
  const teamRunner = new TeamRunner(teams, missions, cards, registry, port)
  const roomRunner = new RoomRunner(teams, rooms, registry, port)
  const reports = new ReportService(missions, cards, port)
  const supervisor = new OpenCodeSupervisor(port)
  const settings = new SettingsService(join(app.getPath('userData'), 'settings.json'))
  return {
    registry,
    roles,
    teams,
    missions,
    cards,
    rooms,
    teamRunner,
    roomRunner,
    reports,
    port,
    supervisor,
    settings,
    workspaceFor: (bot) => new WorkspaceProvider(bot.workspace)
  }
}
