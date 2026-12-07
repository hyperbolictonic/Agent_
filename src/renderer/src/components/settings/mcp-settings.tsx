import { useEffect, useRef, useState } from 'react'
import { label, type LabelKey } from '../../../../shared/labels'
import type { McpPreset, McpServerConfig } from '../../../../shared/mcp'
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
import { Button } from '@/components/ui/button'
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

/** One configured server: its names, its error, and its enable switch. */
function ServerRow({
  server,
  error,
  busy,
  onToggle
}: {
  server: McpServerConfig
  error?: string
  /** Any MCP write is in flight, so every switch waits. */
  busy: boolean
  onToggle: () => void
}): React.JSX.Element {
  const displayed = server.title ?? server.name
  return (
    <li className={MCP_ROW}>
      <div className="min-w-0 flex-1 break-words">
        <Title>{displayed}</Title>
        {server.title && server.title !== server.name ? (
          <MetaText as="p" className="mt-1 break-words">
            {server.name}
          </MetaText>
        ) : null}
        {error ? <p className="mt-1 text-xs text-destructive">{error}</p> : null}
      </div>
      <ToggleSwitch
        checked={server.enabled}
        disabled={busy}
        labelText={label('settings.mcp.toggle', { name: displayed })}
        onChange={onToggle}
      />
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
  apply: (preset: McpPreset) => Promise<void>
  add: (input: AddMcpServerInput) => Promise<void>
}

/**
 * Every MCP write rewrites the whole server list, so only one may run at a
 * time: a second read-modify-write can drop the change made by the first.
 */
function useMcpWrites(): McpWrites {
  const setMcpServerEnabled = useAppStore((state) => state.setMcpServerEnabled)
  const addMcpServer = useAppStore((state) => state.addMcpServer)
  const applyMcpPreset = useAppStore((state) => state.applyMcpPreset)
  const [busy, setBusy] = useState(false)
  const [rowErrors, setRowErrors] = useState<Record<string, string>>({})
  const [presetOutcome, setPresetOutcome] = useState<PresetOutcome | null>(null)
  const [writeError, setWriteError] = useState<string | null>(null)

  const write = async (action: () => Promise<void>): Promise<void> => {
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

  return { busy, rowErrors, presetOutcome, writeError, toggle, apply, add }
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
          {label('settings.mcp.status.unavailable')}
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

/** The filtered list, with the empty and no-match states it can fall back to. */
function McpServerList({
  servers,
  query,
  rowErrors,
  busy,
  onToggle
}: {
  servers: McpServerConfig[]
  query: string
  rowErrors: Record<string, string>
  busy: boolean
  onToggle: (server: McpServerConfig) => void
}): React.JSX.Element {
  const needle = query.trim().toLowerCase()
  const visible =
    needle === ''
      ? servers
      : servers.filter((server) =>
          `${server.title ?? server.name} ${server.name}`.toLowerCase().includes(needle)
        )

  if (servers.length === 0) return <HintText>{label('settings.mcp.empty')}</HintText>
  if (visible.length === 0) return <HintText>{label('settings.mcp.noMatch')}</HintText>
  return (
    <ul className="divide-y divide-border rounded-lg border border-border">
      {visible.map((server) => (
        <ServerRow
          key={server.name}
          server={server}
          error={rowErrors[server.name]}
          busy={busy}
          onToggle={() => onToggle(server)}
        />
      ))}
    </ul>
  )
}

/**
 * Settings tab for the MCP servers the app owns: enable them, add one, or apply
 * a shipped preset. Status per server is a workspace concern and is not shown.
 */
export function McpSettings(): React.JSX.Element {
  const servers = useAppStore((state) => state.mcpServers)
  const writes = useMcpWrites()
  const [query, setQuery] = useState('')
  const [createOpen, setCreateOpen] = useState(false)
  const addButton = useRef<HTMLButtonElement | null>(null)
  const wasOpen = useRef(false)

  // Closing the dialog hands focus back to the button that opened it.
  useEffect(() => {
    if (!createOpen && wasOpen.current) addButton.current?.focus()
    wasOpen.current = createOpen
  }, [createOpen])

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
        value={query}
        onChange={setQuery}
        labelText={label('settings.mcp.search')}
        clearLabel={label('settings.mcp.searchClear')}
      />

      <McpServerList
        servers={servers}
        query={query}
        rowErrors={writes.rowErrors}
        busy={writes.busy}
        onToggle={(server) => void writes.toggle(server)}
      />

      <McpCreateDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        existingNames={servers.map((server) => server.name)}
        busy={writes.busy}
        onAdd={writes.add}
        onCreated={() => setQuery('')}
      />
    </Stack>
  )
}
