import { resolveInstructions, resolveModel, resolvePermissions } from '../../shared/agent-config'
import type { CreateChatParticipant } from '../../shared/chat-contracts'
import type { ChatParticipant } from '../../shared/chat-types'
import type { Settings } from '../../shared/settings'
import type { SpendMode } from '../../shared/spend'
import type { Bot } from '../../shared/types'
import type { RoleRegistry } from '../roles/registry'
import { chatHandle, type ResolvedParticipant } from './registry'

/** Turn a requested roster into participants plus the files each one needs. */
export async function resolveParticipants(
  entries: CreateChatParticipant[],
  settings: Settings,
  bots: Bot[],
  roles: RoleRegistry,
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
      const role = await roles.get(bot.profile.roleID)
      const skillIDs = [...new Set([...bot.profile.skillIDs, ...(role?.skillIDs ?? [])])]
      const mode: SpendMode = entry.spendMode ?? before?.spendMode ?? settings.defaultSpendMode
      const model = entry.model ?? resolveModel(bot.profile, defaults, mode)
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
          spendMode: mode,
          model: entry.model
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
