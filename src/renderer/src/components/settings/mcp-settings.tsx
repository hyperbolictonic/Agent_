import { useEffect, useRef, useState } from 'react'
import { label, type LabelKey } from '../../../../shared/labels'
import type {
  McpOpenCodeServer,
  McpPreset,
  McpServerConfig,
  McpServerState
} from '../../../../shared/mcp'
import type { AddMcpServerInput } from '../../../../shared/mcp-settings'
import { MCP_PRESETS } from '../../../../shared/mcp-presets'
import {
  Grow,
  HintText,
  MetaText,
  Row,
  SearchField,
  Stack,
  Title,
  ToggleSwitch
} from '@/components/common'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  MCP_STATUS,
  useActiveMcpScope,
  useMcpDiscovered,
  useMcpQuery,
  useMcpStatuses
} from '@/components/tools/mcp-status'
import { useAppStore } from '@/stores/app-store'
import { McpCreateDialog } from './mcp-create-dialog'

/** The last preset write, announced inline under the preset rows. */
type PresetOutcome = { kind: 'applied' | 'error'; name: string }

/** The one row frame shared by a server row and a preset row. */
const MCP_ROW = 'flex items-start gap-3 p-4'

/** Preset labels arrive as data, so their keys are plain strings. */
function presetLabel(key: string): string {
  return label(key as LabelKey)
}

/** Remove the error for one row, keeping the same object when there is nothing to drop. */
function withoutKey(errors: Record<string, string>, key: string): Record<string, string> {
  if (errors[key] === undefined) return errors
  const next = { ...errors }
  delete next[key]
  return next
}

/** One server row: names, an optional source line, live status, error, and switch. */
function ServerRow({
  server,
  status,
  error,
  tag,
  note,
  checked,
  busy,
  labelText,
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
  checked: boolean
  /** Any MCP write is in flight, so every switch waits. */
  busy: boolean
  labelText: string
  onToggle: () => void
}): React.JSX.Element {
  const displayed = server.title ?? server.name
  const source = [tag, note].filter(Boolean).join(' · ')
  return (
    <li className={MCP_ROW}>
      <div className="min-w-0 flex-1 break-words">
        <Row wrap>
          <Title>{displayed}</Title>
          {status ? (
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
        {error ? <p className="mt-1 text-xs text-destructive">{error}</p> : null}
      </div>
      <ToggleSwitch checked={checked} disabled={busy} labelText={labelText} onChange={onToggle} />
    </li>
  )
}

/** One shipped preset and the action that writes its servers. */
function PresetRow({
  preset,
  disabled,
  onApply
}: {
  preset: McpPreset
  disabled: boolean
  onApply: () => void
}): React.JSX.Element {
  const name = presetLabel(preset.nameKey)
  return (
    <li className={MCP_ROW}>
      <Grow as="div">
        <Title>{name}</Title>
        <p className="mt-1 block text-sm text-muted-foreground">{presetLabel(preset.summaryKey)}</p>
      </Grow>
      <Button
        variant="outline"
        size="sm"
        disabled={disabled}
        aria-label={label('settings.mcp.applyNamed', { name })}
        onClick={onApply}
      >
        {label('settings.mcp.apply')}
      </Button>
    </li>
  )
}

/** The write half of the tab: the one-write gate, the last errors, the last outcome. */
interface McpWrites {
  busy: boolean
  rowErrors: Record<string, string>
  presetOutcome: PresetOutcome | null
  writeError: string | null
  toggle: (server: McpServerConfig) => Promise<void>
  toggleDiscovered: (server: McpOpenCodeServer) => Promise<void>
  apply: (preset: McpPreset) => Promise<void>
  add: (input: AddMcpServerInput) => Promise<void>
}

/**
 * Every MCP write rewrites the whole server list, so only one may run at a
 * time: a second read-modify-write can drop the change made by the first.
 */
function useMcpWrites(reloadDiscovered: () => Promise<void>): McpWrites {
  const setMcpServerEnabled = useAppStore((state) => state.setMcpServerEnabled)
  const addMcpServer = useAppStore((state) => state.addMcpServer)
  const applyMcpPreset = useAppStore((state) => state.applyMcpPreset)
  const [busy, setBusy] = useState(false)
  const [rowErrors, setRowErrors] = useState<Record<string, string>>({})
  const [presetOutcome, setPresetOutcome] = useState<PresetOutcome | null>(null)
  const [writeError, setWriteError] = useState<string | null>(null)

  const write = async (action: () => Promise<unknown>): Promise<void> => {
    setBusy(true)
    try {
      await action()
    } finally {
      setBusy(false)
    }
  }

  const toggle = async (server: McpServerConfig): Promise<void> => {
    const name = server.title ?? server.name
    setWriteError(null)
    setRowErrors((current) => withoutKey(current, server.name))
    try {
      await write(() => setMcpServerEnabled(server.name, !server.enabled))
    } catch {
      // The store kept the old value, so the switch snaps back on its own.
      const message = label('settings.mcp.toggleError', { name })
      setRowErrors((current) => ({ ...current, [server.name]: message }))
      setWriteError(message)
    }
  }

  const apply = async (preset: McpPreset): Promise<void> => {
    const name = presetLabel(preset.nameKey)
    setWriteError(null)
    setPresetOutcome(null)
    try {
      await write(() => applyMcpPreset(preset.id))
      setPresetOutcome({ kind: 'applied', name })
    } catch {
      setPresetOutcome({ kind: 'error', name })
    }
  }

  const add = (input: AddMcpServerInput): Promise<void> => write(() => addMcpServer(input))

  /** A discovered server is switched with a workspace override, then re-read. */
  const toggleDiscovered = async (server: McpOpenCodeServer): Promise<void> => {
    const name = server.title ?? server.name
    setWriteError(null)
    try {
      // `checked` is `!disabled`, so the click asks for the current disabled flag.
      await write(async () => {
        await window.api.setMcpDiscoveredEnabled({ name: server.name, enabled: server.disabled })
        await reloadDiscovered()
      })
    } catch {
      setWriteError(label('settings.mcp.opencode.toggleError', { name }))
    }
  }

  return { busy, rowErrors, presetOutcome, writeError, toggle, toggleDiscovered, apply, add }
}

/** Title and the only action that opens the add dialog. */
function McpHeader({
  busy,
  addRef,
  onAdd
}: {
  busy: boolean
  addRef: React.RefObject<HTMLButtonElement | null>
  onAdd: () => void
}): React.JSX.Element {
  return (
    <Row>
      <Title as="h2" className="flex-1">
        {label('settings.mcp.title')}
      </Title>
      <Button ref={addRef} variant="outline" size="sm" disabled={busy} onClick={onAdd}>
        {label('settings.mcp.add')}
      </Button>
    </Row>
  )
}

/** The shipped presets, each applied in one write, plus the last outcome. */
function McpPresets({
  busy,
  outcome,
  onApply
}: {
  busy: boolean
  outcome: PresetOutcome | null
  onApply: (preset: McpPreset) => void
}): React.JSX.Element | null {
  if (MCP_PRESETS.length === 0) return null
  return (
    <section aria-label={label('settings.mcp.presets')} className="rounded-lg border border-border">
      <div className="border-b border-border/60 px-4 py-2">
        <Title>{label('settings.mcp.presets')}</Title>
      </div>
      <ul className="divide-y divide-border">
        {MCP_PRESETS.map((preset) => (
          <PresetRow
            key={preset.id}
            preset={preset}
            disabled={busy}
            onApply={() => onApply(preset)}
          />
        ))}
      </ul>
      {outcome ? (
        <div className="border-t border-border/60 px-4 py-2">
          {outcome.kind === 'applied' ? (
            <div role="status">
              <HintText className="p-0">
                {label('settings.mcp.applied', { name: outcome.name })}
              </HintText>
            </div>
          ) : (
            <div role="alert">
              <HintText tone="danger" className="p-0">
                {label('settings.mcp.presetError', { name: outcome.name })}
              </HintText>
            </div>
          )}
        </div>
      ) : null}
    </section>
  )
}

/** What the tab does, the one status caveat, and the last failed write. */
function McpIntro({ error }: { error: string | null }): React.JSX.Element {
  return (
    <>
      <div>
        <p className="text-sm leading-5 text-muted-foreground">
          {label('settings.mcp.description')}
        </p>
        <MetaText as="p" className="mt-1">
          {label('settings.mcp.status.activeWorkspace')}
        </MetaText>
      </div>
      {error ? (
        <p
          role="alert"
          className="rounded-lg border border-destructive/30 p-3 text-xs break-words text-destructive"
        >
          {error}
        </p>
      ) : null}
    </>
  )
}

/** The app-owned rows, already filtered, with the states the page can be in. */
function McpServerList({
  servers,
  empty,
  noMatch,
  rowErrors,
  statuses,
  busy,
  onToggle
}: {
  servers: McpServerConfig[]
  /** Neither group has any server at all. */
  empty: boolean
  /** Neither group has a row matching the search. */
  noMatch: boolean
  rowErrors: Record<string, string>
  statuses: Record<string, McpServerState>
  busy: boolean
  onToggle: (server: McpServerConfig) => void
}): React.JSX.Element | null {
  if (empty) return <HintText>{label('settings.mcp.empty')}</HintText>
  if (noMatch) return <HintText>{label('settings.mcp.noMatch')}</HintText>
  if (servers.length === 0) return null
  return (
    <ul className="divide-y divide-border rounded-lg border border-border">
      {servers.map((server) => (
        <ServerRow
          key={server.name}
          server={server}
          status={statuses[server.name]}
          error={rowErrors[server.name]}
          checked={server.enabled}
          busy={busy}
          labelText={label('settings.mcp.toggle', { name: server.title ?? server.name })}
          onToggle={() => onToggle(server)}
        />
      ))}
    </ul>
  )
}

/** Servers OpenCode installs globally, switched off through a workspace override. */
function OpenCodeServers({
  servers,
  statuses,
  busy,
  onToggle
}: {
  servers: McpOpenCodeServer[]
  statuses: Record<string, McpServerState>
  busy: boolean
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
            onToggle={() => onToggle(server)}
          />
        ))}
      </ul>
    </section>
  )
}

/** Return focus to the button that opened the dialog when it closes. */
function useAddFocus(open: boolean, button: React.RefObject<HTMLButtonElement | null>): void {
  const wasOpen = useRef(false)
  useEffect(() => {
    if (!open && wasOpen.current) button.current?.focus()
    wasOpen.current = open
  }, [open, button])
}

/**
 * Settings tab for the MCP servers the app owns — enable them, add one, or apply
 * a shipped preset — plus the ones OpenCode installs, with live workspace status.
 */
export function McpSettings(): React.JSX.Element {
  const servers = useAppStore((state) => state.mcpServers)
  const discovered = useMcpDiscovered(servers)
  const { botID, chatID } = useActiveMcpScope()
  const statuses = useMcpStatuses({ botID, chatID, servers, discovered: discovered.servers })
  const writes = useMcpWrites(discovered.reload)
  const search = useMcpQuery(servers, discovered.servers)
  const [createOpen, setCreateOpen] = useState(false)
  const addButton = useRef<HTMLButtonElement | null>(null)
  useAddFocus(createOpen, addButton)

  return (
    <Stack>
      <McpHeader busy={writes.busy} addRef={addButton} onAdd={() => setCreateOpen(true)} />
      <McpIntro error={writes.writeError} />

      <McpPresets
        busy={writes.busy}
        outcome={writes.presetOutcome}
        onApply={(preset) => void writes.apply(preset)}
      />

      <SearchField
        value={search.query}
        onChange={search.setQuery}
        labelText={label('settings.mcp.search')}
        clearLabel={label('settings.mcp.searchClear')}
      />

      <McpServerList
        servers={search.visibleOwned}
        empty={search.empty}
        noMatch={search.noMatch}
        rowErrors={writes.rowErrors}
        statuses={statuses}
        busy={writes.busy}
        onToggle={(server) => void writes.toggle(server)}
      />

      <OpenCodeServers
        servers={search.visibleOpen}
        statuses={statuses}
        busy={writes.busy}
        onToggle={(server) => void writes.toggleDiscovered(server)}
      />

      <McpCreateDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        existingNames={servers.map((server) => server.name)}
        busy={writes.busy}
        onAdd={writes.add}
        onCreated={() => search.setQuery('')}
      />
    </Stack>
  )
}
