import { useEffect, useMemo, useState } from 'react'
import { useAppStore } from '@/stores/app-store'
import { useChatStore } from '@/stores/chat-store'
import type { LabelKey } from '../../../../shared/labels'
import type { McpOpenCodeServer, McpServerConfig, McpServerState } from '../../../../shared/mcp'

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

/** Shown while no workspace is selected; a stable value keeps renders flat. */
const NO_STATUS: Record<string, McpServerState> = {}

/**
 * When to use: read the state the active workspace reports for each server it
 * knows, whether the app owns it or OpenCode installs it. Names with no live
 * state are left out, so their rows stay unbadged.
 */
export function useMcpStatuses({
  botID,
  chatID,
  servers,
  discovered
}: {
  botID: string | null
  chatID: string | null
  servers: McpServerConfig[]
  /** Servers found in OpenCode's own config; they report a state once seen there. */
  discovered: McpOpenCodeServer[]
}): Record<string, McpServerState> {
  const [result, setResult] = useState<{
    scope: string
    statuses: Record<string, McpServerState>
  } | null>(null)
  const scope = chatID ? `chat:${chatID}` : botID ? `bot:${botID}` : null

  useEffect(() => {
    if (!scope) return
    let active = true
    const known = new Set([...servers, ...discovered].map((server) => server.name))
    const input = chatID ? { chatID } : { botID: botID as string }
    void window.api
      .listMcpServers(input)
      .then((infos) => {
        if (!active) return
        const statuses = Object.fromEntries(
          infos.filter((info) => known.has(info.name)).map((info) => [info.name, info.status])
        )
        setResult({ scope, statuses })
      })
      .catch(() => {
        // Status is decoration here: a failed read leaves the rows unbadged.
        if (active) setResult({ scope, statuses: NO_STATUS })
      })
    return () => {
      active = false
    }
  }, [scope, botID, chatID, servers, discovered])

  // A result for another workspace says nothing about this one.
  return scope && result?.scope === scope ? result.statuses : NO_STATUS
}

/**
 * Read OpenCode's own server list. A missing bridge (preload not reloaded) or a
 * failed read is an empty list, never a throw: discovery is additive.
 */
async function readDiscovered(): Promise<McpOpenCodeServer[]> {
  if (typeof window.api.discoverMcpServers !== 'function') return []
  try {
    return await window.api.discoverMcpServers()
  } catch {
    return []
  }
}

/**
 * When to use: list the servers OpenCode's global config installs that the app
 * does not already own, so the settings tab can offer them. A failed read is an
 * empty list, not an error.
 */
export function useMcpDiscovered(owned: McpServerConfig[]): {
  servers: McpOpenCodeServer[]
  reload: () => Promise<void>
} {
  const [found, setFound] = useState<McpOpenCodeServer[]>([])
  // An app-owned definition wins, so its row is the only one for that name.
  const servers = useMemo(
    () => found.filter((server) => !owned.some((item) => item.name === server.name)),
    [found, owned]
  )

  // Resolves once the refreshed list is in state, so a caller can hold a write
  // gate open until the rows it re-enables are showing the new value.
  const reload = async (): Promise<void> => {
    setFound(await readDiscovered())
  }

  useEffect(() => {
    let active = true
    void readDiscovered().then((list) => {
      if (active) setFound(list)
    })
    return () => {
      active = false
    }
  }, [])

  return { servers, reload }
}

/** Filter by the search text, matching the displayed title and the raw name. */
function filterServers<T extends { name: string; title?: string }>(
  servers: T[],
  query: string
): T[] {
  const needle = query.trim().toLowerCase()
  if (needle === '') return servers
  return servers.filter((server) =>
    `${server.title ?? server.name} ${server.name}`.toLowerCase().includes(needle)
  )
}

/** One search box over both groups, so the page never filters one and not the other. */
export interface McpQuery {
  query: string
  setQuery: (query: string) => void
  visibleOwned: McpServerConfig[]
  visibleOpen: McpOpenCodeServer[]
  empty: boolean
  noMatch: boolean
}

/**
 * When to use: filter the app-owned and OpenCode-installed servers by one search
 * string, and decide whether the page is empty or merely unmatched.
 */
export function useMcpQuery(owned: McpServerConfig[], open: McpOpenCodeServer[]): McpQuery {
  const [query, setQuery] = useState('')
  const visibleOwned = filterServers(owned, query)
  const visibleOpen = filterServers(open, query)
  const empty = owned.length === 0 && open.length === 0
  const noMatch = !empty && visibleOwned.length === 0 && visibleOpen.length === 0
  return { query, setQuery, visibleOwned, visibleOpen, empty, noMatch }
}
