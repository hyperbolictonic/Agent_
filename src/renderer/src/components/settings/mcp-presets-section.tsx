import { useRef } from 'react'
import { label } from '../../../../shared/labels'
import type { McpPreset, McpServerConfig, McpServerState } from '../../../../shared/mcp'
import { MCP_PRESETS } from '../../../../shared/mcp-presets'
import { Grow, HintText, MetaText, Row, Title, ToggleSwitch } from '@/components/common'
import { Button } from '@/components/ui/button'
import { usesMcpBroker } from './google-workspace-setup'
import type { McpSignIn } from './mcp-sign-in'
import { SignInAll } from './mcp-sign-in-controls'
import { MCP_ROW, presetLabel, type PresetOutcome } from './mcp-presets-data'

/** The preset that has its own setup flow instead of a plain add. */
const GOOGLE_PRESET_ID = 'google-workspace'

/** How many of a preset's members are configured, and how many of those are on. */
function presetMembers(
  preset: McpPreset,
  owned: ReadonlyMap<string, McpServerConfig>
): { present: number; enabled: number } {
  const members = preset.servers.flatMap((server) => {
    const found = owned.get(server.name)
    return found ? [found] : []
  })
  return { present: members.length, enabled: members.filter((member) => member.enabled).length }
}

/**
 * The configured members that can be signed in, in preset order. A Google server
 * reports `connected` without a token (tools/list needs no auth), so the batch
 * cannot wait for `needs_auth`.
 */
function needsAuth(
  preset: McpPreset,
  owned: ReadonlyMap<string, McpServerConfig>,
  statuses: Record<string, McpServerState>
): string[] {
  return preset.servers
    .filter(
      (server) =>
        owned.has(server.name) &&
        (statuses[server.name] === 'needs_auth' || statuses[server.name] === 'connected')
    )
    .map((server) => server.name)
}

/**
 * What a bulk run may sign in, and how many members it leaves to their own row.
 * A brokered server has no attempt to open: its sign-in is a browser consent
 * run by the app, and nine of them in a row would open nine tabs.
 */
function signInPlan(
  preset: McpPreset,
  owned: ReadonlyMap<string, McpServerConfig>,
  statuses: Record<string, McpServerState>
): { servers: string[]; skipped: number } {
  const candidates = needsAuth(preset, owned, statuses)
  const servers = candidates.filter((server) => !usesMcpBroker(server))
  return { servers, skipped: candidates.length - servers.length }
}

/** One preset: its switch, the count when it is partly on, and its actions. */
function PresetRow({
  preset,
  busy,
  setup,
  present,
  enabled,
  action,
  onToggle,
  onSetup
}: {
  preset: McpPreset
  busy: boolean
  /** Google keeps a text action so credentials and scopes stay editable. */
  setup: boolean
  present: number
  enabled: number
  /** An extra action for this row, e.g. signing its members in. */
  action?: React.ReactNode
  /** The opener travels with the toggle so focus can return to the switch. */
  onToggle: (next: boolean, opener: HTMLButtonElement | null) => void
  onSetup: (opener: HTMLElement | null) => void
}): React.JSX.Element {
  const name = presetLabel(preset.nameKey)
  const on = present > 0 && enabled === present
  const partial = present > 0 && enabled > 0 && enabled < present
  const switchRef = useRef<HTMLButtonElement | null>(null)
  const partialId = `preset-partial-${preset.id}`
  return (
    <li className={MCP_ROW}>
      <Grow as="div">
        <Title>{name}</Title>
        <p className="mt-1 block text-sm text-muted-foreground">{presetLabel(preset.summaryKey)}</p>
        {partial ? (
          <div id={partialId}>
            <MetaText as="p" className="mt-1">
              {label('settings.mcp.preset.partial', { enabled, total: present })}
            </MetaText>
          </div>
        ) : null}
      </Grow>
      <Row>
        {action}
        {setup ? (
          <Button
            variant="outline"
            size="sm"
            disabled={busy}
            aria-label={label('settings.mcp.google.setupNamed')}
            onClick={(event) => onSetup(event.currentTarget)}
          >
            {label('settings.mcp.google.setup')}
          </Button>
        ) : null}
        <ToggleSwitch
          ref={switchRef}
          checked={on}
          disabled={busy}
          labelText={label('settings.mcp.preset.toggle', { name })}
          describedBy={partial ? partialId : undefined}
          onChange={() => onToggle(!on, switchRef.current)}
        />
      </Row>
    </li>
  )
}

/** The shipped presets as switches, plus the last outcome. */
export function McpPresets({
  busy,
  outcome,
  servers,
  statuses,
  signIn,
  onApply,
  onSetup,
  setEnabled
}: {
  busy: boolean
  outcome: PresetOutcome | null
  /** The app-owned servers, which decide what is present and what is on. */
  servers: McpServerConfig[]
  /** What the workspace reports, which decides who still needs a sign-in. */
  statuses: Record<string, McpServerState>
  /** Present once the page can open sign-in attempts. */
  signIn?: McpSignIn
  /** Add and enable every member, for a preset with none configured yet. */
  onApply: (preset: McpPreset) => void
  /** Open the setup dialog, remembering which control opened it. */
  onSetup: (opener: HTMLElement | null) => void
  setEnabled: (preset: McpPreset, enabled: boolean) => void
}): React.JSX.Element | null {
  if (MCP_PRESETS.length === 0) return null
  const owned = new Map(servers.map((server) => [server.name, server]))
  return (
    <section aria-label={label('settings.mcp.presets')} className="rounded-lg border border-border">
      <div className="border-b border-border/60 px-4 py-2">
        <Title>{label('settings.mcp.presets')}</Title>
      </div>
      <ul className="divide-y divide-border">
        {MCP_PRESETS.map((preset) => {
          const setup = preset.id === GOOGLE_PRESET_ID
          const { present, enabled } = presetMembers(preset, owned)
          const plan = signInPlan(preset, owned, statuses)
          const name = presetLabel(preset.nameKey)
          return (
            <PresetRow
              key={preset.id}
              preset={preset}
              busy={busy}
              setup={setup}
              present={present}
              enabled={enabled}
              action={
                setup && signIn ? (
                  <SignInAll
                    servers={plan.servers}
                    skipped={plan.skipped}
                    title={name}
                    progress={signIn.all}
                    busy={signIn.busy}
                    onStart={signIn.startAll}
                    onCancel={signIn.cancelAll}
                  />
                ) : undefined
              }
              onSetup={onSetup}
              onToggle={(next, opener) => {
                if (!next) return setEnabled(preset, false)
                if (present > 0) return setEnabled(preset, true)
                return setup ? onSetup(opener) : onApply(preset)
              }}
            />
          )
        })}
      </ul>
      {outcome ? (
        <div className="border-t border-border/60 px-4 py-2">
          {outcome.kind === 'applied' ? (
            <div role="status">
              <HintText className="p-0">
                {outcome.message ?? label('settings.mcp.applied', { name: outcome.name })}
              </HintText>
            </div>
          ) : (
            <div role="alert">
              <HintText tone="danger" className="p-0">
                {outcome.message ?? label('settings.mcp.presetError', { name: outcome.name })}
              </HintText>
            </div>
          )}
        </div>
      ) : null}
    </section>
  )
}
