import type { Bot } from '../../shared/types'
import type { Services } from '../composition'

/** Resolve a bot by id, throwing when the id is unknown. */
export async function requireBot(services: Services, id: string): Promise<Bot> {
  const bot = await services.registry.get(id)
  if (!bot) throw new Error('Bot not found')
  return bot
}
