import { useAppStore } from '@/stores/app-store'
import { useChatStore } from '@/stores/chat-store'
import type { LabelKey } from '../../../../shared/labels'
import type { McpServerState } from '../../../../shared/mcp'

/**
 * When to use: render the label and badge variant for a status OpenCode reports
 * for an MCP server. Shared by the tools pane and the settings tab.
 */
export const MCP_STATUS: Record<
  McpServerState,
  { key: LabelKey; variant: 'secondary' | 'outline' | 'destructive' }
> = {
  connected: { key: 'settings.mcp.status.connected', variant: 'secondary' },
  pending: { key: 'settings.mcp.status.pending', variant: 'outline' },
  disabled: { key: 'settings.mcp.status.disabled', variant: 'outline' },
  failed: { key: 'settings.mcp.status.failed', variant: 'destructive' },
  needs_auth: { key: 'settings.mcp.status.needsAuth', variant: 'destructive' }
}

/**
 * When to use: find the bot or chat whose MCP config is the active one. A chat
 * wins over the bot it belongs to, because its config can differ.
 */
export function useActiveMcpScope(): { botID: string | null; chatID: string | null } {
  const botID = useAppStore((state) => state.activeBotID)
  const sessionID = useAppStore((state) => state.activeSessionID)
  const chatID = useChatStore(
    (state) => state.chats.find((chat) => chat.sessionID === sessionID)?.id ?? null
  )
  return { botID, chatID }
}
