import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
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

/** How often a `pending` server is re-read; it settles on OpenCode's clock, not ours. */
const PENDING_POLL_MS = 3000

/**
 * Read the live state of the servers this page knows. A failed read is an empty
 * map, never a throw: status is decoration, so the rows stay unbadged.
 */
async function readStatuses(
  input: { botID: string } | { chatID: string },
  known: Set<string>
): Promise<Record<string, McpServerState>> {
  try {
    const infos = await window.api.listMcpServers(input)
    return Object.fromEntries(
      infos.filter((info) => known.has(info.name)).map((info) => [info.name, info.status])
    )
  } catch {
    return NO_STATUS
  }
}

/**
 * When to use: read the state the active workspace reports for each server it
 * knows, whether the app owns it or OpenCode installs it, and re-read it after a
 * write or a finished sign-in. Names with no live state stay out, so their rows
 * stay unbadged.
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
}): {
  statuses: Record<string, McpServerState>
  /** Re-read the active workspace's states; resolves once they are in state. */
  reload: () => Promise<void>
} {
  const [result, setResult] = useState<{
    scope: string
    statuses: Record<string, McpServerState>
  } | null>(null)
  const scope = chatID ? `chat:${chatID}` : botID ? `bot:${botID}` : null
  /** Newest read started; a read only applies if nothing newer has applied. */
  const generation = useRef(0)
  const applied = useRef(0)
  /** Reads run one after another, so an older result can never land last. */
  const queue = useRef<Promise<void>>(Promise.resolve())
  const active = useRef(scope)

  // Written in an effect, so the scope a read compares against is settled.
  useEffect(() => {
    active.current = scope
  }, [scope])

  const enqueue = useCallback(
    (scopeKey: string, input: { botID: string } | { chatID: string }, known: Set<string>) => {
      const ticket = ++generation.current
      const read = queue.current.then(async () => {
        const statuses = await readStatuses(input, known)
        // A read for a scope the page has left never paints over the new one.
        if (ticket <= applied.current || scopeKey !== active.current) return
        applied.current = ticket
        setResult({ scope: scopeKey, statuses })
      })
      queue.current = read.catch(() => undefined)
      return read
    },
    []
  )

  /**
   * The request one read makes: the workspace input and the names it may paint.
   * Memoised on its inputs, so a write or a reload always asks for the current one.
   */
  const snapshot = useCallback((): {
    input: { botID: string } | { chatID: string }
    known: Set<string>
  } => {
    return {
      input: chatID ? { chatID } : { botID: botID as string },
      known: new Set([...servers, ...discovered].map((server) => server.name))
    }
  }, [botID, chatID, servers, discovered])

  useEffect(() => {
    if (!scope) return
    const { input, known } = snapshot()
    void enqueue(scope, input, known)
  }, [scope, snapshot, enqueue])

  // Resolves once this read is the one applied, so a caller can announce a
  // finished sign-in beside the rows that already show it.
  const reload = useCallback(async (): Promise<void> => {
    if (!scope) return
    const { input, known } = snapshot()
    await enqueue(scope, input, known)
  }, [scope, snapshot, enqueue])

  /**
   * Re-read while anything is `pending`. OpenCode answers `pending` until it has
   * connected, so a single read at panel load leaves the row saying "connecting"
   * long after the server settled — the browser finished and the app never asked
   * again. Polling stops by itself once nothing is pending.
   */
  useEffect(() => {
    if (!scope) return
    const current = result?.scope === scope ? result.statuses : {}
    if (!Object.values(current).some((state) => state === 'pending')) return
    const timer = setInterval(() => void reload(), PENDING_POLL_MS)
    return () => clearInterval(timer)
  }, [scope, result, reload])

  // A result for another workspace says nothing about this one.
  return {
    statuses: scope && result?.scope === scope ? result.statuses : NO_STATUS,
    reload
  }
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
