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
import { McpRegistry } from './mcp/registry'
import { McpBrokerService, BROKER_PROXY_PORT } from './mcp/broker/service'
import { McpMaterializer } from './mcp/materializer'
import { McpDiscovery } from './mcp/discovery-service'
import { McpBridge } from './mcp/bridge'
import { oauthServiceEnv } from './mcp/oauth'
import { CredentialStore } from './credentials/store'
import { SafeStorageCipher } from './credentials/safe-storage'
import { SettingsService } from './settings'
import { TeamRegistry } from './teams/registry'
import { imagesFolderOf, type ImagesFolderResolver } from './workspaces/images'
import { WorkspaceLocations } from './workspaces/locations'
import { createTerminal, type TerminalRuntime } from './terminal/runtime'
import { broadcastTerminalActivity } from './terminal/activity'
import { ScheduleRegistry } from './schedules/registry'
import { ScheduleLog } from './schedules/log'
import { ScheduleProposalStore } from './schedules/proposals-store'
import {
  ScheduleProposalService,
  type ProposalSessionAgent,
  type ProposalTools
} from './schedules/proposals'
import { ScheduleBridge } from './schedules/bridge'
import { SessionAgentResolver } from './schedules/session-agent'
import { ScheduleRunner } from './schedules/runner'
import { SchedulerService } from './schedules/service'
import { ScheduleToolRunner } from './schedules/tool-runner'
import { ScheduleEstimator } from './schedules/estimate'
import { RunWatcher } from './schedules/watcher'
import { withMcpBridges } from './opencode/adapter/directory-bridge'
import { ForkService } from './sessions/fork-service'
import { SessionForkStore } from './sessions/forks'
import { listSessions, sessionDirectories } from './sessions/owned'
import { ToolboxBridge } from './tools/bridge'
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
  /** The app-owned link from each fork back to the session it copied. */
  forks: SessionForkStore
  /** Forks a session and records that link in one call. */
  forkService: ForkService
  settings: SettingsService
  /** The app-owned MCP server list, persisted with settings. */
  mcp: McpRegistry
  /** Writes the enabled MCP servers into each workspace config. */
  mcpConfig: McpMaterializer
  /** Servers the user installed in OpenCode's own global config. */
  mcpDiscovery: McpDiscovery
  /** OAuth client credentials used when a server's env vars are absent. */
  credentials: CredentialStore
  /** Runs OAuth for preset servers, keeping tokens in the keychain and memory. */
  broker: McpBrokerService
  locations: WorkspaceLocations
  terminal: TerminalRuntime
  scheduler: SchedulerService
  scheduleEstimator: ScheduleEstimator
  scheduleLog: ScheduleLog
  /** The folder generated images belong in, resolved per project when given. */
  images: ImagesFolderResolver
  /** The review queue for agent-authored schedules. */
  scheduleProposals: ScheduleProposalService
  toolbox: ToolboxService
  /** Registers the Toolbox tools with OpenCode; closed on quit. */
  toolboxBridge: ToolboxBridge
  /** Registers the schedule proposal tool with OpenCode; closed on quit. */
  scheduleBridge: ScheduleBridge
  /** Registers the MCP server lookup tool with OpenCode; closed on quit. */
  mcpBridge: McpBridge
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

/** What the scheduling subsystem needs from the services above it. */
interface SchedulingDeps {
  files: { definitions: string; database: string }
  registry: BotRegistry
  settings: SettingsService
  port: OpenCodePort
  chats: ChatRegistry
  projects: ProjectRegistry
  roles: RoleRegistry
  teams: TeamRegistry
  toolbox: ToolboxService
  images: ImagesFolderResolver
}

/**
 * Wire the scheduler and its run log. Approval of an agent proposal goes through
 * the scheduler's own create, so cron, name and agent validation stay in one
 * place rather than being repeated by the review queue.
 */
function createScheduling(deps: SchedulingDeps): {
  scheduler: SchedulerService
  scheduleEstimator: ScheduleEstimator
  scheduleLog: ScheduleLog
} {
  const scheduleLog = new ScheduleLog(deps.files.database, deps.files.definitions)
  const store = new ScheduleRegistry(deps.files.definitions)
  const toolRunner = new ScheduleToolRunner(deps.toolbox, deps.projects, (sessionID, text) =>
    deps.port.prompt(sessionID, text)
  )
  const scheduler = new SchedulerService(
    store,
    new ScheduleRunner(
      deps.registry,
      deps.settings,
      deps.port,
      deps.chats,
      deps.projects,
      deps.roles,
      deps.teams,
      new RunWatcher(),
      deps.images
    ),
    () => Date.now(),
    scheduleLog,
    undefined,
    toolRunner
  )
  const scheduleEstimator = new ScheduleEstimator(
    deps.registry,
    deps.settings,
    deps.port,
    store,
    scheduleLog
  )
  return { scheduler, scheduleEstimator, scheduleLog }
}

/** What the agent proposal queue needs to resolve an agent, project and session. */
interface ReviewDeps {
  database: string
  registry: BotRegistry
  projects: ProjectRegistry
  tools: ProposalTools
  sessionAgent: ProposalSessionAgent
}

/**
 * Wire the agent proposal queue. It is built before the port so its bridge can
 * join the other client-MCP registrations, while approval has to go through the
 * scheduler, which needs that port first; `bind` supplies the scheduler once it
 * exists, so the queue never validates a schedule on its own.
 */
function createScheduleReview(deps: ReviewDeps): {
  scheduleProposals: ScheduleProposalService
  bind(scheduler: SchedulerService): void
} {
  let scheduler: SchedulerService | null = null
  const scheduleProposals = new ScheduleProposalService(
    new ScheduleProposalStore(deps.database),
    async (input) => {
      if (!scheduler) throw new Error('The scheduler is not ready')
      return scheduler.create(input)
    },
    deps.registry,
    deps.projects,
    deps.tools,
    deps.sessionAgent,
    () => Date.now()
  )
  return {
    scheduleProposals,
    bind: (ready) => {
      scheduler = ready
    }
  }
}

/**
 * Wire the session-owner resolver: a chat record answers first, then the bot
 * workspaces are listed so a session created outside the chat flow still names
 * its agent.
 */
function createSessionAgent(deps: {
  registry: BotRegistry
  chats: ChatRegistry
  port: Pick<OpenCodePort, 'sessions'>
}): ProposalSessionAgent {
  const resolver = new SessionAgentResolver({
    chatBot: async (sessionID) =>
      (await deps.chats.list()).find((chat) => chat.sessionID === sessionID)?.botID ?? null,
    sessions: async () => {
      const [bots, chatRows] = await Promise.all([deps.registry.list(), deps.chats.list()])
      return listSessions(deps.port, sessionDirectories(bots, chatRows))
    }
  })
  return (sessionID) => resolver.resolve(sessionID)
}

/**
 * Adapt the toolbox to the proposal queue's small lookup, so schedules do not
 * depend on the toolbox's storage or manifest types.
 */
function proposalTools(toolbox: ToolboxService): ProposalTools {
  return {
    get: async (id) => {
      const detail = await toolbox.get(id)
      if (!detail) return null
      return {
        name: detail.manifest.name,
        version: detail.manifest.version,
        archived: detail.manifest.archivedAt !== null
      }
    }
  }
}

/**
 * The core objects every other service is wired from. Names match `Services`
 * so the caller can spread them into its result.
 */
interface Core {
  settings: SettingsService
  locations: WorkspaceLocations
  images: ImagesFolderResolver
  registry: BotRegistry
  roles: RoleRegistry
  teams: TeamRegistry
  projects: ProjectRegistry
  chats: ChatRegistry
  mcp: McpRegistry
  mcpConfig: McpMaterializer
  mcpDiscovery: McpDiscovery
}

/** The settings store, folder layout and registries every other service depends on. */
function createCore(root: string): Core {
  const settings = new SettingsService(join(app.getPath('userData'), 'settings.json'))
  const locations = new WorkspaceLocations(documentsPath(), settings)
  const images = imagesFolderOf({ settings, locations })
  const registry = new BotRegistry(root, () => locations.agentParent(), images)
  const roles = new RoleRegistry(join(app.getPath('userData'), 'roles.json'))
  const teams = new TeamRegistry(join(app.getPath('userData'), 'teams.json'))
  const projects = new ProjectRegistry(join(app.getPath('userData'), 'projects.json'))
  const chats = new ChatRegistry(new ChatStore(join(app.getPath('userData'), 'chats')), images)
  const discovery = new McpDiscovery(settings, join(app.getPath('home'), '.config', 'opencode'))
  const materializer = new McpMaterializer({ settings, bots: registry, chats, projects, discovery })
  const mcp = new McpRegistry(settings, () => materializer.reconcile())
  return {
    settings,
    locations,
    images,
    registry,
    roles,
    teams,
    projects,
    chats,
    mcp,
    mcpConfig: materializer,
    mcpDiscovery: discovery
  }
}

/**
 * The services that face MCP: the credential store, the adapter port that reads
 * it, and the broker. They are built together because each later one needs the
 * secret path the first provides.
 */
function createMcpWiring(settings: SettingsService): {
  credentials: CredentialStore
  adapterPort: OpenCodePort
  broker: McpBrokerService
} {
  const credentials = new CredentialStore(
    join(app.getPath('userData'), 'credentials.json'),
    new SafeStorageCipher()
  )
  const adapterPort: OpenCodePort = createOpenCodeAdapter(async () => {
    const { mcpServers } = await settings.read()
    return oauthServiceEnv(mcpServers, credentials)
  })
  const broker = new McpBrokerService({
    settings,
    credentials,
    cipher: new SafeStorageCipher(),
    refreshFile: join(app.getPath('userData'), 'mcp-refresh.json'),
    keyFile: join(app.getPath('userData'), 'mcp-proxy-key'),
    open: async (url) => shell.openExternal(url),
    port: BROKER_PROXY_PORT
  })
  return { credentials, adapterPort, broker }
}

/**
 * The fork store and the service that records every fork it creates. They are
 * built together so no caller can create a fork without its source link.
 */
function createSessionForks(port: OpenCodePort): Pick<Services, 'forks' | 'forkService'> {
  const forks = new SessionForkStore(join(app.getPath('userData'), 'session-forks.json'))
  return { forks, forkService: new ForkService(port, forks) }
}

/** Start the broker, then reconcile configs so their URLs point at its proxy. */
function startBroker(broker: McpBrokerService, config: McpMaterializer): void {
  void broker
    .start()
    .then(() => config.reconcile())
    .catch((error) => console.error('[mcp] broker failed to start', error))
}

/** Construct the main-process services once at app startup. */
export function createServices(): Services {
  const root = join(app.getPath('userData'), 'bots')
  const core = createCore(root)
  const { settings, locations, images, registry, roles, teams, projects, chats } = core
  const { credentials, adapterPort, broker } = createMcpWiring(settings)
  const toolbox = new ToolboxService(
    join(app.getPath('userData'), 'tools'),
    join(app.getPath('userData'), 'tools.db')
  )
  const toolboxBridge = new ToolboxBridge(toolbox, adapterPort)
  const schedulesFile = join(app.getPath('userData'), 'schedules.json')
  const schedulesDb = join(app.getPath('userData'), 'schedules.db')
  const sessionAgent = createSessionAgent({ registry, chats, port: adapterPort })
  const review = createScheduleReview({
    database: schedulesDb,
    registry,
    projects,
    tools: proposalTools(toolbox),
    sessionAgent
  })
  const scheduleBridge = new ScheduleBridge(review.scheduleProposals, adapterPort)
  const mcpBridge = new McpBridge(settings, adapterPort)
  const port = withMcpBridges(adapterPort, [toolboxBridge, scheduleBridge, mcpBridge])
  const chatRunner = new ChatRunner(
    registry,
    chats,
    roles,
    settings,
    port,
    (parent) => locations.chatParent(parent),
    projects,
    teams,
    images
  )
  const supervisor = new OpenCodeSupervisor(port)
  const terminal = createTerminal({
    registry,
    chats,
    notifyActivity: broadcastTerminalActivity
  })
  const scheduling = createScheduling({
    files: { definitions: schedulesFile, database: schedulesDb },
    registry,
    settings,
    port,
    chats,
    projects,
    roles,
    teams,
    toolbox,
    images
  })
  review.bind(scheduling.scheduler)
  // Configs must point at the port the broker actually bound, so reconcile runs
  // once it is listening; before that, `urlFor` answers null and a server would
  // be written with its upstream instead of the proxy.
  core.mcpConfig.useBroker((name) => broker.routeFor(name))
  startBroker(broker, core.mcpConfig)
  return {
    ...core,
    ...createSessionForks(port),
    credentials,
    broker,
    chatRunner,
    port,
    supervisor,
    terminal,
    scheduler: scheduling.scheduler,
    scheduleEstimator: scheduling.scheduleEstimator,
    scheduleLog: scheduling.scheduleLog,
    scheduleProposals: review.scheduleProposals,
    toolbox,
    toolboxBridge,
    scheduleBridge,
    mcpBridge,
    workspaceFor: (bot) => new WorkspaceProvider(bot.workspace, osFiles),
    workspaceForChat: (chat) => new WorkspaceProvider(chat.workspace, osFiles)
  }
}
