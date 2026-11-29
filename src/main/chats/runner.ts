import { resolveInstructions, resolveModel, resolvePermissions } from '../../shared/agent-config'
import type { CreateChatInput } from '../../shared/chat-contracts'
import type { ChatParticipant, CreatedChat } from '../../shared/chat-types'
import type { SpendMode } from '../../shared/spend'
import type { BotRegistry } from '../bots/registry'
import type { OpenCodePort } from '../opencode/port'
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
    private readonly port: OpenCodePort
  ) {}

  async create(input: CreateChatInput): Promise<CreatedChat> {
    const bots = await this.bots.list()
    const settings = await this.settings.read()
    const defaults = { freeModel: settings.defaultFreeModel, paidModel: settings.defaultPaidModel }
    const byID = new Map(bots.map((bot) => [bot.id, bot]))
    const taken = new Set<string>()
    const resolved: ResolvedParticipant[] = []

    for (const entry of input.participants) {
      if (entry.kind === 'agent') {
        const bot = byID.get(entry.id)
        if (!bot) throw new Error(`Agent not found: ${entry.name}`)
        const role = await this.roles.get(bot.profile.roleID)
        const skillIDs = [...new Set([...bot.profile.skillIDs, ...(role?.skillIDs ?? [])])]
        const mode: SpendMode = entry.spendMode ?? settings.defaultSpendMode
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
            handle: chatHandle(entry.name, taken),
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

      const participant: ChatParticipant = {
        kind: 'opencode',
        id: entry.id,
        name: entry.name,
        handle: entry.id,
        description: entry.description?.trim() || `${entry.name}, an OpenCode agent.`
      }
      if (taken.has(participant.handle)) {
        throw new Error(`Two participants share the handle ${participant.handle}`)
      }
      taken.add(participant.handle)
      resolved.push({ participant, instructions: '' })
    }

    const host = resolved.find((item) => item.participant.kind === 'agent')
    const hostID = host?.participant.id ?? bots[0]?.id
    if (!hostID) throw new Error('Create an agent before starting a chat')
    const hostMode = host?.participant.spendMode ?? settings.defaultSpendMode
    const hostModel = resolveModel(byID.get(hostID)?.profile, defaults, hostMode)

    const name =
      input.name?.trim() || `Chat with ${resolved.map((item) => item.participant.name).join(', ')}`

    const chat = await this.chats.create(name, hostID, resolved, input.brief)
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
}
