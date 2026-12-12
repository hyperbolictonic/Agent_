import { label } from '../../../../shared/labels'
import type { McpOpenCodeServer, McpServerConfig, McpServerState } from '../../../../shared/mcp'
import { HintText, MetaText, Row, Title, ToggleSwitch } from '@/components/common'
import { Badge } from '@/components/ui/badge'
import { MCP_STATUS } from '@/components/tools/mcp-status'
import { rowSignIn } from './mcp-sign-in-flow'
import { MCP_SERVER_LIST_ID } from './mcp-sign-in'
import type { McpSignIn, RowSignInProps } from './mcp-sign-in'
import { SignInButton, SignInDetail } from './mcp-sign-in-controls'
import { brokerLine, type BrokerState } from './mcp-broker-status'
import { MCP_ROW } from './mcp-presets-data'

/** One server row: names, an optional source line, live status, error, and switch. */
function ServerRow({
  server,
  status,
  error,
  tag,
  note,
  brokerText,
  checked,
  busy,
  labelText,
  signIn,
  onToggle
}: {
  server: Pick<McpServerConfig, 'name' | 'title'>
  /** What the active workspace reports, when it knows this server at all. */
  status?: McpServerState
  error?: string
  /** Muted source, e.g. the tab a server came from. */
  tag?: string
  /** Muted detail beside the source, e.g. the transport. */
  note?: string
  /** The broker's line for a Google row, which OpenCode's status cannot report. */
  brokerText?: string
  checked: boolean
  /** Any MCP write is in flight, so every switch waits. */
  busy: boolean
  labelText: string
  /** Set for an app-owned row whose server reports it needs a sign-in. */
  signIn?: RowSignInProps
  onToggle: () => void
}): React.JSX.Element {
  const displayed = server.title ?? server.name
  const source = [tag, note].filter(Boolean).join(' · ')
  return (
    <li className={MCP_ROW} tabIndex={-1}>
      <div className="min-w-0 flex-1 break-words">
        <Row wrap>
          <Title>{displayed}</Title>
          {status && !brokerText ? (
            // One verdict per row: a brokered server's badge would say
            // `needs_auth` while the line below says Authorised, because
            // OpenCode no longer performs that sign-in at all.
            <Badge variant={MCP_STATUS[status].variant}>{label(MCP_STATUS[status].key)}</Badge>
          ) : null}
        </Row>
        {server.title && server.title !== server.name ? (
          <MetaText as="p" className="mt-1 break-words">
            {server.name}
          </MetaText>
        ) : null}
        {source ? (
          <MetaText as="p" className="mt-1">
            {source}
          </MetaText>
        ) : null}
        {brokerText ? (
          <MetaText as="p" className="mt-1">
            {brokerText}
          </MetaText>
        ) : null}
        {error ? <p className="mt-1 text-xs text-destructive">{error}</p> : null}
        {signIn ? <SignInDetail {...signIn} /> : null}
      </div>
      <Row>
        {signIn ? <SignInButton {...signIn} /> : null}
        <ToggleSwitch checked={checked} disabled={busy} labelText={labelText} onChange={onToggle} />
      </Row>
    </li>
  )
}

/**
 * Whether a row offers sign-in. Google's servers report `connected` while
 * unauthenticated, because tools/list is answered without a token, so gating on
 * `needs_auth` alone would hide the only way to grant access.
 */
function offersSignIn(state: McpServerState | undefined): boolean {
  return state === 'needs_auth' || state === 'connected'
}

/**
 * When to use: decide whether a server the app did not create can be signed in to.
 * It asks only what the row can know for certain — remote, and not switched off.
 * OpenCode's status is not a reliable gate here: a discovered server can have none
 * at all, or report `disabled` while the toggle the user just flipped has not been
 * re-read, and a failed server is exactly the one that needs re-authorising.
 */
function discoveredOffersSignIn(server: McpOpenCodeServer): boolean {
  return !server.disabled && server.transport === 'remote'
}

/**
 * When to use: list the app-owned servers with their live status, their write
 * errors, and a sign-in action for the ones that need one.
 */
export function McpServerList({
  servers,
  empty,
  noMatch,
  rowErrors,
  statuses,
  broker,
  busy,
  signIn,
  onToggle
}: {
  servers: McpServerConfig[]
  /** Neither group has any server at all. */
  empty: boolean
  /** Neither group has a row matching the search. */
  noMatch: boolean
  rowErrors: Record<string, string>
  statuses: Record<string, McpServerState>
  /** The app's broker, which knows about Google tokens OpenCode cannot see. */
  broker?: Record<string, BrokerState>
  busy: boolean
  signIn?: McpSignIn
  onToggle: (server: McpServerConfig) => void
}): React.JSX.Element | null {
  if (empty) return <HintText>{label('settings.mcp.empty')}</HintText>
  if (noMatch) return <HintText>{label('settings.mcp.noMatch')}</HintText>
  if (servers.length === 0) return null
  return (
    <ul
      id={MCP_SERVER_LIST_ID}
      tabIndex={-1}
      className="divide-y divide-border rounded-lg border border-border"
    >
      {servers.map((server) => (
        <ServerRow
          key={server.name}
          server={server}
          status={statuses[server.name]}
          error={rowErrors[server.name]}
          brokerText={brokerLine(broker?.[server.name]) ?? undefined}
          checked={server.enabled}
          busy={busy}
          labelText={label('settings.mcp.toggle', { name: server.title ?? server.name })}
          signIn={
            signIn && offersSignIn(statuses[server.name]) ? rowSignIn(signIn, server) : undefined
          }
          onToggle={() => onToggle(server)}
        />
      ))}
    </ul>
  )
}

/** When to use: list the servers OpenCode installs globally, off through an override. */
export function OpenCodeServers({
  servers,
  statuses,
  busy,
  signIn,
  onToggle
}: {
  servers: McpOpenCodeServer[]
  statuses: Record<string, McpServerState>
  busy: boolean
  signIn?: McpSignIn
  onToggle: (server: McpOpenCodeServer) => void
}): React.JSX.Element | null {
  if (servers.length === 0) return null
  return (
    <section
      aria-label={label('settings.mcp.opencode.title')}
      className="rounded-lg border border-border"
    >
      <div className="border-b border-border/60 px-4 py-2">
        <Title>{label('settings.mcp.opencode.title')}</Title>
        <HintText className="mt-1 p-0">{label('settings.mcp.opencode.hint')}</HintText>
      </div>
      <ul className="divide-y divide-border">
        {servers.map((server) => (
          <ServerRow
            key={server.name}
            server={server}
            status={statuses[server.name]}
            tag={label('settings.mcp.opencode.source')}
            note={label(
              server.transport === 'local'
                ? 'settings.mcp.create.local'
                : 'settings.mcp.create.remote'
            )}
            checked={!server.disabled}
            busy={busy}
            labelText={label('settings.mcp.toggle', { name: server.title ?? server.name })}
            signIn={
              signIn && discoveredOffersSignIn(server)
                ? // The app does not own this server's client, so its row signs in
                  // through OpenCode's own attempt rather than the broker.
                  rowSignIn(signIn, server, true)
                : undefined
            }
            onToggle={() => onToggle(server)}
          />
        ))}
      </ul>
    </section>
  )
}
