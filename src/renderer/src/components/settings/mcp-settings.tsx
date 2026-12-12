import { useEffect, useRef, useState } from 'react'
import { label } from '../../../../shared/labels'
import type {
  McpOpenCodeServer,
  McpPreset,
  McpServerConfig,
  McpServerState
} from '../../../../shared/mcp'
import type { AddMcpServerInput } from '../../../../shared/mcp-settings'
import { MetaText, Row, SearchField, Stack, Title } from '@/components/common'
import { Button } from '@/components/ui/button'
import {
  useActiveMcpScope,
  useMcpDiscovered,
  useMcpQuery,
  useMcpStatuses,
  type McpQuery
} from '@/components/tools/mcp-status'
import { useAppStore } from '@/stores/app-store'
import { GoogleWorkspaceMcpDialog } from './google-workspace-mcp-dialog'
import { useMcpBrokerStatus, type BrokerState } from './mcp-broker-status'
import { McpCreateDialog } from './mcp-create-dialog'
import type { McpSignIn } from './mcp-sign-in'
import { MCP_SETTINGS_ID, useMcpSignIn } from './mcp-sign-in-flow'
import { McpSignInDialog } from './mcp-sign-in-dialog'
import { googleSuccess, presetLabel, type PresetOutcome } from './mcp-presets-data'
import { McpPresets } from './mcp-presets-section'
import { McpServerList, OpenCodeServers } from './mcp-server-rows'

/** Remove the error for one row, keeping the same object when there is nothing to drop. */
function withoutKey(errors: Record<string, string>, key: string): Record<string, string> {
  if (errors[key] === undefined) return errors
  const next = { ...errors }
  delete next[key]
  return next
}

/** The write half of the tab: the one-write gate, the last errors, the last outcome. */
interface McpWrites {
  busy: boolean
  rowErrors: Record<string, string>
  presetOutcome: PresetOutcome | null
  writeError: string | null
  /** The gate itself, so a dialog can commit its own form inside it. */
  write: (action: () => Promise<unknown>) => Promise<void>
  toggle: (server: McpServerConfig) => Promise<void>
  toggleDiscovered: (server: McpOpenCodeServer) => Promise<void>
  apply: (preset: McpPreset) => Promise<void>
  setPresetEnabled: (preset: McpPreset, enabled: boolean) => Promise<void>
  add: (input: AddMcpServerInput) => Promise<void>
  /** Replaces the preset outcome line, e.g. after a setup dialog finishes. */
  announce: (outcome: PresetOutcome) => void
}

/** The one-write gate: every MCP write runs inside it, one at a time. */
function useWriteGate(): {
  busy: boolean
  run: (action: () => Promise<unknown>) => Promise<void>
} {
  const [busy, setBusy] = useState(false)
  const run = async (action: () => Promise<unknown>): Promise<void> => {
    setBusy(true)
    try {
      await action()
    } finally {
      setBusy(false)
    }
  }
  return { busy, run }
}

/** Preset writes: adding a whole preset, and switching its configured members. */
function usePresetWrites(
  run: (action: () => Promise<unknown>) => Promise<void>,
  setWriteError: (message: string | null) => void
): {
  presetOutcome: PresetOutcome | null
  apply: (preset: McpPreset) => Promise<void>
  setPresetEnabled: (preset: McpPreset, enabled: boolean) => Promise<void>
  announce: (outcome: PresetOutcome) => void
} {
  const applyMcpPreset = useAppStore((state) => state.applyMcpPreset)
  const setMcpPresetEnabled = useAppStore((state) => state.setMcpPresetEnabled)
  const [presetOutcome, setPresetOutcome] = useState<PresetOutcome | null>(null)

  const apply = async (preset: McpPreset): Promise<void> => {
    const name = presetLabel(preset.nameKey)
    setWriteError(null)
    setPresetOutcome(null)
    try {
      await run(() => applyMcpPreset(preset.id))
      setPresetOutcome({ kind: 'applied', name })
    } catch {
      setPresetOutcome({ kind: 'error', name })
    }
  }

  /** Switch the configured members of a preset; the store carries the new state. */
  const setPresetEnabled = async (preset: McpPreset, enabled: boolean): Promise<void> => {
    const name = presetLabel(preset.nameKey)
    setWriteError(null)
    try {
      await run(() => setMcpPresetEnabled(preset.id, enabled))
    } catch {
      setWriteError(label('settings.mcp.presetError', { name }))
    }
  }

  return { presetOutcome, apply, setPresetEnabled, announce: setPresetOutcome }
}

function useMcpWrites(reloadDiscovered: () => Promise<void>): McpWrites {
  const setMcpServerEnabled = useAppStore((state) => state.setMcpServerEnabled)
  const addMcpServer = useAppStore((state) => state.addMcpServer)
  const { busy, run } = useWriteGate()
  const [rowErrors, setRowErrors] = useState<Record<string, string>>({})
  const [writeError, setWriteError] = useState<string | null>(null)
  const presets = usePresetWrites(run, setWriteError)

  const toggle = async (server: McpServerConfig): Promise<void> => {
    const name = server.title ?? server.name
    setWriteError(null)
    setRowErrors((current) => withoutKey(current, server.name))
    try {
      await run(() => setMcpServerEnabled(server.name, !server.enabled))
    } catch {
      // The store kept the old value, so the switch snaps back on its own.
      const message = label('settings.mcp.toggleError', { name })
      setRowErrors((current) => ({ ...current, [server.name]: message }))
      setWriteError(message)
    }
  }

  const add = (input: AddMcpServerInput): Promise<void> => run(() => addMcpServer(input))

  /** A discovered server is switched with a workspace override, then re-read. */
  const toggleDiscovered = async (server: McpOpenCodeServer): Promise<void> => {
    const name = server.title ?? server.name
    setWriteError(null)
    try {
      // `checked` is `!disabled`, so the click asks for the current disabled flag.
      await run(async () => {
        await window.api.setMcpDiscoveredEnabled({ name: server.name, enabled: server.disabled })
        await reloadDiscovered()
      })
    } catch {
      setWriteError(label('settings.mcp.opencode.toggleError', { name }))
    }
  }

  return {
    busy,
    rowErrors,
    presetOutcome: presets.presetOutcome,
    writeError,
    write: run,
    toggle,
    toggleDiscovered,
    apply: presets.apply,
    setPresetEnabled: presets.setPresetEnabled,
    add,
    announce: presets.announce
  }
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

/** Return focus to the button that opened the dialog when it closes. */
function useAddFocus(open: boolean, button: React.RefObject<HTMLButtonElement | null>): void {
  const wasOpen = useRef(false)
  useEffect(() => {
    if (!open && wasOpen.current) button.current?.focus()
    wasOpen.current = open
  }, [open, button])
}

/** Open state for the Google setup dialog; each open starts a fresh draft. */
function useSetupDialog(): {
  open: boolean
  token: number
  openDialog: (opener?: HTMLElement | null) => void
  setOpen: (open: boolean) => void
} {
  const [open, setOpen] = useState(false)
  const [token, setToken] = useState(0)
  const opener = useRef<HTMLElement | null>(null)
  const wasOpen = useRef(false)

  // Focus returns to the exact control that opened the dialog: switch or button.
  useEffect(() => {
    if (!open && wasOpen.current) opener.current?.focus()
    wasOpen.current = open
  }, [open])

  return {
    open,
    token,
    openDialog: (element) => {
      opener.current = element ?? null
      setToken((value) => value + 1)
      setOpen(true)
    },
    setOpen
  }
}

/** The rows half of the tab: presets, the search box, and both server lists. */
function McpSettingsLists({
  servers,
  statuses,
  broker,
  writes,
  signIn,
  search,
  onSetup
}: {
  /** The app-owned servers, which decide what the presets describe. */
  servers: McpServerConfig[]
  statuses: Record<string, McpServerState>
  /** The broker's view of the Google rows, which OpenCode's status cannot report. */
  broker: Record<string, BrokerState>
  writes: McpWrites
  signIn: McpSignIn
  search: McpQuery
  /** Open the setup dialog, remembering which control opened it. */
  onSetup: (opener: HTMLElement | null) => void
}): React.JSX.Element {
  return (
    <>
      <McpPresets
        busy={writes.busy}
        outcome={writes.presetOutcome}
        servers={servers}
        statuses={statuses}
        signIn={signIn}
        onApply={(preset) => void writes.apply(preset)}
        onSetup={onSetup}
        setEnabled={(preset, enabled) => void writes.setPresetEnabled(preset, enabled)}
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
        broker={broker}
        busy={writes.busy}
        signIn={signIn}
        onToggle={(server) => void writes.toggle(server)}
      />

      <OpenCodeServers
        servers={search.visibleOpen}
        statuses={statuses}
        busy={writes.busy}
        signIn={signIn}
        onToggle={(server) => void writes.toggleDiscovered(server)}
      />
    </>
  )
}

/**
 * Settings tab for the MCP servers the app owns — enable them, add one, or apply
 * a shipped preset — plus the ones OpenCode installs, with live workspace status.
 */
export function McpSettings(): React.JSX.Element {
  const servers = useAppStore((state) => state.mcpServers)
  const discovered = useMcpDiscovered(servers)
  const active = useActiveMcpScope()
  // This tab is global, but a status is reported per workspace. With no session
  // open the first bot stands in, so the rows are badged and sign-in is offered
  // without the user having to work out that a bot has to be selected first.
  const fallbackBot = useAppStore((state) => state.bots[0]?.id ?? null)
  const botID = active.chatID ? null : (active.botID ?? fallbackBot)
  const { chatID } = active
  const { statuses, reload } = useMcpStatuses({
    botID,
    chatID,
    servers,
    discovered: discovered.servers
  })
  const broker = useMcpBrokerStatus(servers)
  // A finished sign-in can change what the broker holds, so both reads refresh.
  const reloadAll = (): Promise<void> => reload().then(() => broker.reload())
  const writes = useMcpWrites(discovered.reload)
  const signIn = useMcpSignIn({ botID, chatID, reload: reloadAll, announce: writes.announce })
  const search = useMcpQuery(servers, discovered.servers)
  const google = useSetupDialog()
  const [createOpen, setCreateOpen] = useState(false)
  const addButton = useRef<HTMLButtonElement | null>(null)
  useAddFocus(createOpen, addButton)

  return (
    <Stack id={MCP_SETTINGS_ID} tabIndex={-1}>
      <McpHeader busy={writes.busy} addRef={addButton} onAdd={() => setCreateOpen(true)} />
      <McpIntro error={writes.writeError} />

      <McpSettingsLists
        servers={servers}
        statuses={statuses}
        broker={broker.statuses}
        writes={writes}
        signIn={signIn}
        search={search}
        onSetup={google.openDialog}
      />

      <McpCreateDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        existingNames={servers.map((server) => server.name)}
        busy={writes.busy}
        onAdd={writes.add}
        onCreated={() => search.setQuery('')}
      />

      <McpSignInDialog
        key={signIn.dialog.attempt?.attemptID ?? 'closed'}
        open={signIn.dialog.open}
        attempt={signIn.dialog.attempt}
        saving={signIn.dialog.saving}
        error={signIn.dialog.error}
        onClose={signIn.dialog.onClose}
        onSubmit={signIn.dialog.onSubmit}
      />

      <GoogleWorkspaceMcpDialog
        key={google.token}
        open={google.open}
        onOpenChange={google.setOpen}
        runWrite={writes.write}
        onApplied={() => {
          search.setQuery('')
          writes.announce(googleSuccess())
        }}
      />
    </Stack>
  )
}
