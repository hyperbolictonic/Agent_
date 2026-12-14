import { randomUUID } from 'node:crypto'
import { join } from 'node:path'
import type { AgentIconRef, AgentProfile, Bot, ModelRef } from '../../shared/types'
import { DEFAULT_ROLE_ID } from '../../shared/roles'
import { JsonStore } from '../storage/json-store'
import { initializeWorkspaceRepo } from '../workspaces/git'
import type { ImagesFolderResolver } from '../workspaces/images'
import { workspaceFolder } from '../workspaces/locations'
import { scaffoldWorkspace, upsertImagesRule, writeAgentsDocument } from './workspace'

const COLORS = ['#f97316', '#22d3ee', '#a3e635', '#f472b6', '#818cf8']

/** A partial update to an agent profile. */
export interface BotPatch {
  color?: string
  avatar?: AgentIconRef | null
  avatarBackground?: string | null
  profile?: {
    roleID?: string
    freeModel?: ModelRef | null
    paidModel?: ModelRef | null
    skillIDs?: string[]
    description?: string
    persona?: string
    method?: string
    output?: string
    steps?: number | null
  }
}

/** Set or clear an optional free-text profile field. */
function applyText(
  profile: AgentProfile,
  key: 'description' | 'persona' | 'method' | 'output',
  value?: string
): void {
  if (value === undefined) return
  const trimmed = value.trim()
  if (trimmed) profile[key] = trimmed
  else delete profile[key]
}

/** Fill in a profile for agents saved before profiles existed. */
function withProfile(bot: Bot): Bot {
  return {
    ...bot,
    profile: {
      ...bot.profile,
      roleID: bot.profile?.roleID ?? DEFAULT_ROLE_ID,
      skillIDs: bot.profile?.skillIDs ?? []
    }
  }
}

/** Store and create bots, and keep every bot workspace scaffolded. */
export class BotRegistry {
  private readonly store: JsonStore<Bot[]>

  constructor(
    root: string,
    private readonly agentParent: () => Promise<string> = async () => join(root, 'agents'),
    private readonly images?: ImagesFolderResolver
  ) {
    this.store = new JsonStore(join(root, 'bots.json'), () => [])
  }

  /** The images folder this agent's AGENTS.md should name, when known. */
  private async imagesFolder(): Promise<string | undefined> {
    return this.images ? await this.images() : undefined
  }

  async list(): Promise<Bot[]> {
    const bots = await this.store.read()
    return bots.map(withProfile)
  }

  async get(id: string): Promise<Bot | undefined> {
    const bots = await this.list()
    return bots.find((bot) => bot.id === id)
  }

  async ensureDefault(): Promise<Bot[]> {
    const bots = await this.list()
    const images = await this.imagesFolder()
    if (bots.length > 0) {
      await Promise.all(
        bots.map(async (bot) => {
          await scaffoldWorkspace(bot, undefined, images)
          // An existing AGENTS.md is the user's; the rule goes in its own block.
          await upsertImagesRule(join(bot.workspace, 'AGENTS.md'), images)
        })
      )
      return bots
    }
    const bot = await this.create('Assistant')
    return [bot]
  }

  async create(name: string, instructions?: string): Promise<Bot> {
    const bots = await this.list()
    const id = randomUUID()
    const workspace = join(await this.agentParent(), workspaceFolder(name, id))
    const bot: Bot = {
      id,
      name: name.trim() || 'Assistant',
      color: COLORS[bots.length % COLORS.length],
      createdAt: Date.now(),
      workspace,
      profile: { roleID: DEFAULT_ROLE_ID, skillIDs: [] }
    }
    await scaffoldWorkspace(bot, instructions, await this.imagesFolder())
    await initializeWorkspaceRepo(bot.workspace)
    await this.store.write([...bots, bot])
    return bot
  }

  /** Rewrite an agent's AGENTS.md after its role or skills change. */
  async writeAgents(bot: Bot, instructions: string): Promise<void> {
    await writeAgentsDocument(bot, instructions, await this.imagesFolder())
  }

  async update(id: string, patch: BotPatch): Promise<Bot> {
    const bots = await this.list()
    const index = bots.findIndex((bot) => bot.id === id)
    if (index === -1) throw new Error('Agent not found')

    const next: Bot = { ...bots[index] }
    if (patch.color !== undefined) next.color = patch.color
    if (patch.avatar === null) delete next.avatar
    else if (patch.avatar !== undefined) next.avatar = patch.avatar
    if (patch.avatarBackground === null) next.avatarBackground = null
    else if (patch.avatarBackground !== undefined) {
      next.avatarBackground = patch.avatarBackground
    }

    if (patch.profile) {
      const profile: AgentProfile = { ...next.profile }
      if (patch.profile.roleID) profile.roleID = patch.profile.roleID
      if (patch.profile.skillIDs) profile.skillIDs = patch.profile.skillIDs
      if (patch.profile.freeModel === null) delete profile.freeModel
      else if (patch.profile.freeModel) profile.freeModel = patch.profile.freeModel
      if (patch.profile.paidModel === null) delete profile.paidModel
      else if (patch.profile.paidModel) profile.paidModel = patch.profile.paidModel
      applyText(profile, 'description', patch.profile.description)
      applyText(profile, 'persona', patch.profile.persona)
      applyText(profile, 'method', patch.profile.method)
      applyText(profile, 'output', patch.profile.output)
      if (patch.profile.steps === null) delete profile.steps
      else if (patch.profile.steps !== undefined) profile.steps = patch.profile.steps
      next.profile = profile
    }

    const updated = [...bots]
    updated[index] = next
    await this.store.write(updated)
    return next
  }
}
