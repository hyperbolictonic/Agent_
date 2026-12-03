import { useMemo } from 'react'
import { useAppStore } from '@/stores/app-store'
import { useChatStore } from '@/stores/chat-store'
import type { FileTarget } from '@/lib/file-url'

/**
 * The workspace the active session runs in: its chat workspace when the session
 * belongs to a chat, otherwise the agent's own workspace.
 */
export function useWorkspaceTarget(): FileTarget | null {
  const botID = useAppStore((state) => state.activeBotID)
  const sessionID = useAppStore((state) => state.activeSessionID)
  const chat = useChatStore((state) => state.chats.find((item) => item.sessionID === sessionID))
  const chatID = chat?.id ?? null

  return useMemo(() => {
    if (chatID) return { chatID }
    return botID ? { botID } : null
  }, [botID, chatID])
}
