import { useCallback, useEffect, useMemo, useState } from 'react'
import { label } from '../../../../shared/labels'
import type { McpServerConfig } from '../../../../shared/mcp'
import { usesMcpBroker } from './google-workspace-setup'

/** What the app's broker holds for one server, as a row can show it. */
export interface BrokerState {
  /** True when a refresh token is held, so a valid access token can be recovered. */
  authorised: boolean
  /** Local clock time the access token stops working, or null when none is cached. */
  until: string | null
}

/** Shown until the first read lands; a stable value keeps renders flat. */
const NONE: Record<string, BrokerState> = {}

/** An expiry as the local clock time, or null when there is none to show. */
function localTime(expiresAt: number | null): string | null {
  if (expiresAt === null || !Number.isFinite(expiresAt)) return null
  return new Date(expiresAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

/** The broker's view of one server; a failed read leaves the row with no line. */
async function readBroker(name: string): Promise<BrokerState | null> {
  try {
    const status = await window.api.mcpBrokerStatus({ name })
    return { authorised: status.authorised, until: localTime(status.expiresAt) }
  } catch {
    return null
  }
}

/** Read every brokered server at once; one failure only drops that row's line. */
async function readBrokerStatuses(names: string[]): Promise<Record<string, BrokerState>> {
  if (names.length === 0 || typeof window.api.mcpBrokerStatus !== 'function') return NONE
  const statuses: Record<string, BrokerState> = {}
  await Promise.all(
    names.map(async (name) => {
      const state = await readBroker(name)
      if (state) statuses[name] = state
    })
  )
  return statuses
}

/** The broker names among the servers the page knows, once each. */
function brokerNames(servers: Pick<McpServerConfig, 'name'>[]): string[] {
  const names = servers.map((server) => server.name).filter(usesMcpBroker)
  return [...new Set(names)].sort()
}

/**
 * When to use: read which brokered servers hold a refresh token, so a Google row
 * can say it is authorised even while OpenCode still reports `needs_auth`. Only
 * the brokered names are asked about; any other row never reaches the broker.
 */
export function useMcpBrokerStatus(servers: Pick<McpServerConfig, 'name'>[]): {
  statuses: Record<string, BrokerState>
  /** Re-read the broker, e.g. after a finished sign-in; resolves once applied. */
  reload: () => Promise<void>
} {
  const [statuses, setStatuses] = useState<Record<string, BrokerState>>(NONE)
  // Stable while the server list is unchanged, so one load makes one read.
  const names = useMemo(() => brokerNames(servers), [servers])

  // An async read, so the effect never sets state synchronously on mount.
  useEffect(() => {
    let active = true
    void readBrokerStatuses(names).then((next) => {
      if (active) setStatuses(next)
    })
    return () => {
      active = false
    }
  }, [names])

  const reload = useCallback(async (): Promise<void> => {
    setStatuses(await readBrokerStatuses(names))
  }, [names])

  return { statuses, reload }
}

/** When to use: the line a brokered row shows, or null when there is nothing to say. */
export function brokerLine(state: BrokerState | undefined): string | null {
  if (!state?.authorised) return null
  if (state.until) return label('settings.mcp.broker.authorisedUntil', { time: state.until })
  return label('settings.mcp.broker.authorised')
}
