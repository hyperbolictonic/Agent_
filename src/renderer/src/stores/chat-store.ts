import { create } from 'zustand'
import type { CreateChatInput } from '../../../shared/chat-contracts'
import type { Chat, CreatedChat } from '../../../shared/chat-types'
import { messageOf, settle } from './store-utils'

interface ChatState {
  chats: Chat[]
  error: string | null

  load(): Promise<void>
  create(input: CreateChatInput): Promise<CreatedChat | undefined>
  remove(id: string): Promise<void>
  clearError(): void
}

/** Chats with invited participants, keyed to their OpenCode sessions. */
export const useChatStore = create<ChatState>()((set) => ({
  chats: [],
  error: null,

  async load() {
    try {
      const chats = await window.api.listChats()
      set({ chats, error: null })
    } catch (error) {
      set({ error: messageOf(error) })
    }
  },

  async create(input) {
    return settle(
      set,
      () => window.api.createChat(input),
      (created, state) => ({
        chats: [...state.chats, created.chat]
      })
    )
  },

  async remove(id) {
    await settle(
      set,
      () => window.api.removeChat(id),
      (chats) => ({ chats })
    )
  },

  clearError() {
    set({ error: null })
  }
}))
