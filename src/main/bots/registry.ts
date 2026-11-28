import { randomUUID } from 'node:crypto'
import { join } from 'node:path'
import type { AgentIconRef, Bot } from '../../shared/types'
import { JsonStore } from '../storage/json-store'
import { scaffoldWorkspace } from './workspace'

const COLORS = ['#f97316', '#22d3ee', '#a3e635', '#f472b6', '#818cf8']

/** A partial update to an agent profile. */
export interface BotPatch {
  color?: string
  avatar?: AgentIconRef | null
  avatarBackground?: string | null
}

/** Store and create bots, and keep every bot workspace scaffolded. */
export class BotRegistry {
  private readonly store: JsonStore<Bot[]>

  constructor(private readonly root: string) {
    this.store = new JsonStore(join(root, 'bots.json'), () => [])
  }

  async list(): Promise<Bot[]> {
    return this.store.read()
  }

  async get(id: string): Promise<Bot | undefined> {
    const bots = await this.list()
    return bots.find((bot) => bot.id === id)
  }

  async ensureDefault(): Promise<Bot[]> {
    const bots = await this.list()
    if (bots.length > 0) {
      await Promise.all(bots.map((bot) => scaffoldWorkspace(bot)))
      return bots
    }
    const bot = await this.create('Assistant')
    return [bot]
  }

  async create(name: string, instructions?: string): Promise<Bot> {
    const bots = await this.list()
    const id = randomUUID()
    const bot: Bot = {
      id,
      name: name.trim() || 'Assistant',
      color: COLORS[bots.length % COLORS.length],
      createdAt: Date.now(),
      workspace: join(this.root, id, 'home')
    }
    await scaffoldWorkspace(bot, instructions)
    await this.store.write([...bots, bot])
    return bot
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

    const updated = [...bots]
    updated[index] = next
    await this.store.write(updated)
    return next
  }
}
