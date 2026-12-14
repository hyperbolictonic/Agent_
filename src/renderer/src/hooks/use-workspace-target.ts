import { useMemo } from 'react'
import { useAppStore } from '@/stores/app-store'
import { useChatStore } from '@/stores/chat-store'
import type { FileTarget } from '@/lib/file-url'

/**
 * The workspace the active session runs in: its chat workspace when the session
 * belongs to a chat, otherwise the agent's own workspace. `root` is that
 * workspace's folder, so a consumer can name the file a relative path points at.
 */
export function useWorkspaceTarget(): FileTarget | null {
  const botID = useAppStore((state) => state.activeBotID)
  const sessionID = useAppStore((state) => state.activeSessionID)
  const chat = useChatStore((state) => state.chats.find((item) => item.sessionID === sessionID))
  const botRoot = useAppStore(
    (state) => state.bots.find((item) => item.id === state.activeBotID)?.workspace
  )
  const chatID = chat?.id ?? null
  const chatRoot = chat?.workspace

  return useMemo(() => {
    if (chatID) return { chatID, root: chatRoot }
    return botID ? { botID, root: botRoot } : null
  }, [botID, botRoot, chatID, chatRoot])
}
