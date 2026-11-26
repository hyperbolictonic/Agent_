import { randomUUID } from 'node:crypto'
import { join } from 'node:path'
import type { Bot } from '../../shared/types'
import { JsonStore } from '../storage/json-store'
import { scaffoldWorkspace } from './workspace'

const COLORS = ['#f97316', '#22d3ee', '#a3e635', '#f472b6', '#818cf8']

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
}
