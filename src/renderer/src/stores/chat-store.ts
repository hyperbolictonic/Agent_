import { create } from 'zustand'
import type {
  ConvertSessionInput,
  CreateChatInput,
  UpdateChatParticipantsInput
} from '../../../shared/chat-contracts'
import type { Chat, CreatedChat } from '../../../shared/chat-types'
import type { MoveSessionToProjectInput } from '../../../shared/project-contracts'
import { messageOf, settle } from './store-utils'

interface ChatState {
  chats: Chat[]
  error: string | null

  load(): Promise<void>
  create(input: CreateChatInput): Promise<CreatedChat | undefined>
  convert(input: ConvertSessionInput): Promise<Chat | undefined>
  updateParticipants(input: UpdateChatParticipantsInput): Promise<Chat | undefined>
  moveToProject(input: MoveSessionToProjectInput): Promise<Chat | undefined>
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

  async convert(input) {
    return settle(
      set,
      () => window.api.convertSession(input),
      (chat, state) => ({ chats: [...state.chats, chat] })
    )
  },

  async remove(id) {
    await settle(
      set,
      () => window.api.removeChat(id),
      (chats) => ({ chats })
    )
  },

  async updateParticipants(input) {
    return settle(
      set,
      () => window.api.updateChatParticipants(input),
      (chat, state) => ({
        chats: state.chats.map((item) => (item.id === chat.id ? chat : item))
      })
    )
  },

  async moveToProject(input) {
    return settle(
      set,
      () => window.api.moveSessionToProject(input),
      (chat, state) => ({
        chats: state.chats.some((item) => item.id === chat.id)
          ? state.chats.map((item) => (item.id === chat.id ? chat : item))
          : [...state.chats, chat]
      })
    )
  },

  clearError() {
    set({ error: null })
  }
}))
