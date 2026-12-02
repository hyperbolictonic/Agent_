import { PlugIcon, RefreshCwIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { HintText } from '@/components/common'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useAppStore } from '@/stores/app-store'
import { useChatStore } from '@/stores/chat-store'
import type { McpServerInfo, McpServerState } from '../../../../shared/mcp'

const STATUS: Record<
  McpServerState,
  { label: string; variant: 'secondary' | 'outline' | 'destructive' }
> = {
  connected: { label: 'Connected', variant: 'secondary' },
  pending: { label: 'Connecting', variant: 'outline' },
  disabled: { label: 'Disabled', variant: 'outline' },
  failed: { label: 'Failed', variant: 'destructive' },
  needs_auth: { label: 'Needs sign-in', variant: 'destructive' }
}

type LoadState = { kind: 'ready'; servers: McpServerInfo[] } | { kind: 'error'; message: string }

function ServerRow({ server }: { server: McpServerInfo }): React.JSX.Element {
  const status = STATUS[server.status]

  return (
    <div className="rounded-md border border-border/60 bg-card/30 p-2 text-xs">
      <div className="flex items-center gap-2">
        <PlugIcon className="size-3.5 shrink-0 text-muted-foreground" />
        <span className="truncate font-medium">{server.title ?? server.name}</span>
        <Badge variant={status.variant} className="ms-auto">
          {status.label}
        </Badge>
      </div>
      {server.title && server.title !== server.name ? (
        <p className="mt-0.5 truncate meta-copy">{server.name}</p>
      ) : null}
      {server.error ? <p className="mt-1 text-[11px] text-destructive">{server.error}</p> : null}
    </div>
  )
}

/**
 * The MCP servers the active workspace's OpenCode config provides, with the
 * status OpenCode reports for each.
 * @surface panel.mcp - List the workspace's MCP servers and their status.
 */
export function McpPane(): React.JSX.Element {
  const botID = useAppStore((state) => state.activeBotID)
  const activeSessionID = useAppStore((state) => state.activeSessionID)
  const chat = useChatStore((state) =>
    state.chats.find((item) => item.sessionID === activeSessionID)
  )
  const chatID = chat?.id ?? null
  const [version, setVersion] = useState(0)
  const [result, setResult] = useState<{ key: string; state: LoadState } | null>(null)

  const scope = chatID ? `chat:${chatID}` : botID ? `bot:${botID}` : null
  const key = scope ? `${scope}:${version}` : null

  useEffect(() => {
    if (!key || (!chatID && !botID)) return
    let active = true
    const input = chatID ? { chatID } : { botID: botID as string }
    void window.api
      .listMcpServers(input)
      .then((servers) => {
        if (active) setResult({ key, state: { kind: 'ready', servers } })
      })
      .catch((cause: unknown) => {
        if (!active) return
        setResult({
          key,
          state: {
            kind: 'error',
            message: cause instanceof Error ? cause.message : String(cause)
          }
        })
      })
    return () => {
      active = false
    }
  }, [botID, chatID, key])

  const state = key && result?.key === key ? result.state : null

  return (
    <div className="panel-column">
      <div className="flex h-9 shrink-0 items-center gap-1 border-b border-border/60 px-2">
        <span className="truncate text-xs font-medium text-muted-foreground">MCP servers</span>
        {state?.kind === 'ready' ? (
          <span className="meta-copy">· {state.servers.length}</span>
        ) : null}
        <Button
          variant="ghost"
          size="icon-sm"
          className="ms-auto"
          aria-label="Refresh MCP servers"
          onClick={() => setVersion((value) => value + 1)}
        >
          <RefreshCwIcon />
        </Button>
      </div>
      <div className="pane-fill overflow-auto">
        <div className="flex flex-col gap-2 p-2">
          {!scope ? <HintText>No agent selected.</HintText> : null}
          {scope && state === null ? <HintText>Loading…</HintText> : null}
          {state?.kind === 'error' ? <HintText tone="danger">{state.message}</HintText> : null}
          {state?.kind === 'ready' && state.servers.length === 0 ? (
            <HintText>No MCP servers in this workspace.</HintText>
          ) : null}
          {state?.kind === 'ready'
            ? state.servers.map((server) => <ServerRow key={server.name} server={server} />)
            : null}
        </div>
      </div>
    </div>
  )
}
