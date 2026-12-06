import { app, shell } from 'electron'
import { join } from 'node:path'
import type { Chat } from '../shared/chat-types'
import type { Bot } from '../shared/types'
import { BotRegistry } from './bots/registry'
import { ChatRegistry } from './chats/registry'
import { ChatRunner } from './chats/runner'
import { ChatStore } from './chats/store'
import { WorkspaceProvider } from './computer/workspace-provider'
import type { OsFileApi } from './computer/provider'
import { createOpenCodeAdapter } from './opencode/adapter'
import type { OpenCodePort } from './opencode/port'
import { OpenCodeSupervisor } from './opencode/supervisor'
import { ProjectRegistry } from './projects/registry'
import { RoleRegistry } from './roles/registry'
import { SettingsService } from './settings'
import { TeamRegistry } from './teams/registry'
import { WorkspaceLocations } from './workspaces/locations'
import { createTerminal, type TerminalRuntime } from './terminal/runtime'
import { broadcastTerminalActivity } from './terminal/activity'
import { ScheduleRegistry } from './schedules/registry'
import { ScheduleLog } from './schedules/log'
import { ScheduleRunner } from './schedules/runner'
import { SchedulerService } from './schedules/service'
import { ScheduleToolRunner } from './schedules/tool-runner'
import { ScheduleEstimator } from './schedules/estimate'
import { RunWatcher } from './schedules/watcher'
import { ToolboxBridge, withToolboxBridge } from './tools/bridge'
import { ToolboxService } from './tools/service'

/** The wired services that IPC and the supervisor depend on. */
export interface Services {
  registry: BotRegistry
  roles: RoleRegistry
  teams: TeamRegistry
  projects: ProjectRegistry
  chats: ChatRegistry
  chatRunner: ChatRunner
  port: OpenCodePort
  supervisor: OpenCodeSupervisor
  settings: SettingsService
  locations: WorkspaceLocations
  terminal: TerminalRuntime
  scheduler: SchedulerService
  scheduleEstimator: ScheduleEstimator
  scheduleLog: ScheduleLog
  toolbox: ToolboxService
  /** Registers the Toolbox tools with OpenCode; closed on quit. */
  toolboxBridge: ToolboxBridge
  workspaceFor(bot: Bot): WorkspaceProvider
  /** Chat workspaces expose `.opencode` so generated subagents can be inspected. */
  workspaceForChat(chat: Chat): WorkspaceProvider
}

/** Documents can be unavailable on a bare Linux session; fall back to home. */
function documentsPath(): string {
  try {
    return app.getPath('documents')
  } catch {
    return app.getPath('home')
  }
}

/** The OS file executor; only main may call these. */
const osFiles: OsFileApi = {
  openPath: (path) => shell.openPath(path),
  showItemInFolder: (path) => {
    shell.showItemInFolder(path)
  }
}

/** Construct the main-process services once at app startup. */
export function createServices(): Services {
  const root = join(app.getPath('userData'), 'bots')
  const settings = new SettingsService(join(app.getPath('userData'), 'settings.json'))
  const locations = new WorkspaceLocations(documentsPath(), settings)
  const registry = new BotRegistry(root, () => locations.agentParent())
  const roles = new RoleRegistry(join(app.getPath('userData'), 'roles.json'))
  const teams = new TeamRegistry(join(app.getPath('userData'), 'teams.json'))
  const projects = new ProjectRegistry(join(app.getPath('userData'), 'projects.json'))
  const chats = new ChatRegistry(new ChatStore(join(app.getPath('userData'), 'chats')))
  const adapterPort: OpenCodePort = createOpenCodeAdapter()
  const toolbox = new ToolboxService(
    join(app.getPath('userData'), 'tools'),
    join(app.getPath('userData'), 'tools.db')
  )
  const toolboxBridge = new ToolboxBridge(toolbox, adapterPort)
  const port = withToolboxBridge(adapterPort, toolboxBridge)
  const chatRunner = new ChatRunner(
    registry,
    chats,
    roles,
    settings,
    port,
    (parent) => locations.chatParent(parent),
    projects,
    teams
  )
  const supervisor = new OpenCodeSupervisor(port)
  const terminal = createTerminal({
    registry,
    chats,
    notifyActivity: broadcastTerminalActivity
  })
  const schedulesFile = join(app.getPath('userData'), 'schedules.json')
  const scheduleLog = new ScheduleLog(join(app.getPath('userData'), 'schedules.db'), schedulesFile)
  const scheduleStore = new ScheduleRegistry(schedulesFile)
  const scheduleToolRunner = new ScheduleToolRunner(toolbox, projects, (sessionID, text) =>
    port.prompt(sessionID, text)
  )
  const scheduler = new SchedulerService(
    scheduleStore,
    new ScheduleRunner(registry, settings, port, chats, projects, roles, teams, new RunWatcher()),
    () => Date.now(),
    scheduleLog,
    undefined,
    scheduleToolRunner
  )
  const scheduleEstimator = new ScheduleEstimator(
    registry,
    settings,
    port,
    scheduleStore,
    scheduleLog
  )
  return {
    registry,
    roles,
    teams,
    projects,
    chats,
    chatRunner,
    port,
    supervisor,
    settings,
    locations,
    terminal,
    scheduler,
    scheduleEstimator,
    scheduleLog,
    toolbox,
    toolboxBridge,
    workspaceFor: (bot) => new WorkspaceProvider(bot.workspace, osFiles),
    workspaceForChat: (chat) => new WorkspaceProvider(chat.workspace, osFiles)
  }
}
