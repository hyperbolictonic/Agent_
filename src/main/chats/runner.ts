import { resolveInstructions, resolveModel, resolvePermissions } from '../../shared/agent-config'
import type {
  CreateChatInput,
  CreateChatParticipant,
  UpdateChatParticipantsInput
} from '../../shared/chat-contracts'
import type { Chat, ChatParticipant, CreatedChat } from '../../shared/chat-types'
import type { MoveSessionToProjectInput } from '../../shared/project-contracts'
import type { Project } from '../../shared/project-types'
import type { Settings } from '../../shared/settings'
import type { SpendMode } from '../../shared/spend'
import type { Bot } from '../../shared/types'
import type { BotRegistry } from '../bots/registry'
import type { OpenCodePort } from '../opencode/port'
import { writeProjectConfig } from '../projects/config'
import type { ProjectRegistry } from '../projects/registry'
import type { RoleRegistry } from '../roles/registry'
import type { SettingsService } from '../settings'
import { chatHandle, type ChatRegistry, type ResolvedParticipant } from './registry'

/** Open a chat: materialise its participants and start the coordinating session. */
export class ChatRunner {
  constructor(
    private readonly bots: BotRegistry,
    private readonly chats: ChatRegistry,
    private readonly roles: RoleRegistry,
    private readonly settings: SettingsService,
    private readonly port: OpenCodePort,
    private readonly chatParent?: (override?: string) => Promise<string>,
    private readonly projects?: ProjectRegistry
  ) {}

  async create(input: CreateChatInput): Promise<CreatedChat> {
    const bots = await this.bots.list()
    const settings = await this.settings.read()
    const project = input.projectID ? await this.requireProject(input.projectID) : undefined
    if (project && input.teams?.length) {
      throw new Error('Choose either a project or teams, not both')
    }
    const entries = project ? project.participants : input.participants
    const resolved = await this.resolveParticipants(entries, settings, bots, project?.participants)
    const host = resolved.find((item) => item.participant.kind === 'agent')
    const hostID = host?.participant.id ?? bots[0]?.id
    if (!hostID) throw new Error('Create an agent before starting a chat')

    const defaults = { freeModel: settings.defaultFreeModel, paidModel: settings.defaultPaidModel }
    const hostMode = host?.participant.spendMode ?? settings.defaultSpendMode
    const hostModel = resolveModel(
      bots.find((bot) => bot.id === hostID)?.profile,
      defaults,
      hostMode
    )
    const name =
      input.name?.trim() ||
      project?.name ||
      `Chat with ${resolved.map((item) => item.participant.name).join(', ')}`
    const parent =
      project || !this.chatParent
        ? input.workspaceParent
        : await this.chatParent(input.workspaceParent)

    if (project) await writeProjectConfig(project, resolved)
    const chat = await this.chats.create(
      name,
      hostID,
      resolved,
      project?.brief ?? input.brief,
      input.teams,
      parent,
      project ? { id: project.id, workspace: project.folder } : undefined
    )
    try {
      const session = await this.port.createSession({
        botID: hostID,
        directory: chat.workspace,
        title: name,
        agent: input.primaryAgent,
        model: hostModel
      })
      const linked = await this.chats.attachSession(chat.id, session.id)
      return { chat: linked, session }
    } catch (error) {
      await this.chats.remove(chat.id)
      throw error
    }
  }

  /** Rewrite a project's managed AGENTS.md block and subagent files. */
  async syncProject(project: Project): Promise<void> {
    const bots = await this.bots.list()
    const settings = await this.settings.read()
    const resolved = await this.resolveParticipants(
      project.participants,
      settings,
      bots,
      project.participants
    )
    await writeProjectConfig(project, resolved)
  }

  /** Move an existing session to a project and adopt the project roster. */
  async moveToProject(input: MoveSessionToProjectInput): Promise<Chat> {
    const project = await this.requireProject(input.projectID)
    const bots = await this.bots.list()
    const settings = await this.settings.read()
    const resolved = await this.resolveParticipants(
      project.participants,
      settings,
      bots,
      project.participants
    )
    const host = resolved.find((item) => item.participant.kind === 'agent')
    if (!host) throw new Error('Add one of your agents to the project first')

    await writeProjectConfig(project, resolved)
    await this.port.moveSession(input.sessionID, project.folder)
    return this.chats.linkToProject({
      sessionID: input.sessionID,
      name: input.title?.trim() || project.name,
      botID: host.participant.id,
      workspace: project.folder,
      projectID: project.id,
      participants: project.participants
    })
  }

  /** Edit a running chat's roster and rewrite its workspace to match. */
  async updateParticipants(input: UpdateChatParticipantsInput): Promise<Chat> {
    const chats = await this.chats.list()
    const chat = chats.find((item) => item.id === input.chatID)
    if (!chat) throw new Error('Chat not found')
    if (chat.projectID) {
      throw new Error("This chat uses its project's roster. Edit the project instead.")
    }

    const bots = await this.bots.list()
    const settings = await this.settings.read()
    const resolved = await this.resolveParticipants(
      input.participants,
      settings,
      bots,
      chat.participants
    )
    const host = resolved.find(
      (item) => item.participant.kind === 'agent' && item.participant.id === chat.botID
    )
    if (!host) throw new Error('The host agent has to stay in the chat')
    return this.chats.updateParticipants(chat.id, resolved)
  }

  private async requireProject(id: string): Promise<Project> {
    if (!this.projects) throw new Error('Projects are unavailable')
    const project = await this.projects.get(id)
    if (!project) throw new Error('Project not found')
    return project
  }

  /**
   * Turn the requested roster into the files the chat needs. Existing
   * participants keep their handle, so mentions already in the thread still
   * resolve after an edit.
   */
  private async resolveParticipants(
    entries: CreateChatParticipant[],
    settings: Settings,
    bots: Bot[],
    existing: ChatParticipant[] = []
  ): Promise<ResolvedParticipant[]> {
    const defaults = {
      freeModel: settings.defaultFreeModel,
      paidModel: settings.defaultPaidModel
    }
    const byID = new Map(bots.map((bot) => [bot.id, bot]))
    const previous = new Map(existing.map((item) => [`${item.kind}:${item.id}`, item]))
    const taken = new Set(existing.map((item) => item.handle))
    const seen = new Set<string>()
    const resolved: ResolvedParticipant[] = []

    for (const entry of entries) {
      const key = `${entry.kind}:${entry.id}`
      if (seen.has(key)) throw new Error(`Duplicate participant: ${entry.name}`)
      seen.add(key)
      const before = previous.get(key)

      if (entry.kind === 'agent') {
        const bot = byID.get(entry.id)
        if (!bot) throw new Error(`Agent not found: ${entry.name}`)
        const role = await this.roles.get(bot.profile.roleID)
        const skillIDs = [...new Set([...bot.profile.skillIDs, ...(role?.skillIDs ?? [])])]
        const mode: SpendMode = entry.spendMode ?? before?.spendMode ?? settings.defaultSpendMode
        const model = resolveModel(bot.profile, defaults, mode)
        const description =
          entry.description?.trim() ||
          bot.profile.description?.trim() ||
          role?.summary.trim() ||
          `${bot.name}, an agent in this chat.`
        resolved.push({
          participant: {
            kind: 'agent',
            id: bot.id,
            name: bot.name,
            handle: before?.handle ?? chatHandle(entry.name, taken),
            description,
            spendMode: mode
          },
          instructions: resolveInstructions(role, skillIDs, bot.profile),
          model: model ? `${model.providerID}/${model.id}` : undefined,
          permissions: resolvePermissions(role, skillIDs),
          steps: bot.profile.steps
        })
        continue
      }

      const handle = before?.handle ?? entry.id
      if (!before && taken.has(handle)) {
        throw new Error(`Two participants share the handle ${handle}`)
      }
      taken.add(handle)
      resolved.push({
        participant: {
          kind: 'opencode',
          id: entry.id,
          name: entry.name,
          handle,
          description: entry.description?.trim() || `${entry.name}, an OpenCode agent.`
        },
        instructions: ''
      })
    }

    return resolved
  }
}
