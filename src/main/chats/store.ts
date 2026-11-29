import { join } from 'node:path'
import type { Chat } from '../../shared/chat-types'
import { JsonStore } from '../storage/json-store'

/** Persist chats, their participants, and their workspace paths. */
export class ChatStore {
  private readonly store: JsonStore<Chat[]>

  constructor(readonly root: string) {
    this.store = new JsonStore(join(root, 'chats.json'), () => [])
  }

  read(): Promise<Chat[]> {
    return this.store.read()
  }

  write(chats: Chat[]): Promise<void> {
    return this.store.write(chats)
  }
}
