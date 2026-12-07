# MCP settings and discovery

Status: **v1 implemented** (tab, store, materialization, agent lookup). Per-role/
per-agent/per-team selection remains a later version. Scope (v1): one Settings
tab that lists every available MCP server with an on/off switch, ships baked-in
presets, lets the user add servers, and exposes only enabled servers to agents.
Last updated: 2026-12-07.

## Implemented in v1

- **Settings tab** (`settings/mcp-settings.tsx`): list, per-server `ToggleSwitch`,
  search, add dialog, shipped Reference preset (memory, sequential thinking).
- **Global store**: `Settings.mcpServers`, `McpRegistry`, three IPC actions.
- **Materialization** (`main/mcp/materialize.ts`): the enabled set is written
  into each bot/chat/project workspace's `.opencode/opencode.json` under
  `mcp.servers`, merged so other keys and hand-added servers survive. Runs on
  change, on startup, and after each create.
- **Agent lookup** (`main/mcp/bridge.ts`): a `list` bridge tool returning the
  enabled servers, so an agent can ask what it has without every tool in context.
- **OpenCode-installed servers** (`main/mcp/discovery.ts`): servers from
  `~/.config/opencode/opencode.json` are listed under "From OpenCode"; switching
  one off writes a `disabled: true` override into each workspace, deleting it
  again when re-enabled. No definition is copied.
- **Status**: the tab shows live badges for the active workspace only.

## v1

### Settings tab

A new top-level **MCP** tab in the Settings rail (`SettingsPane` nav), beside
General, Toolbox, Agents, Modules. It shows:

- **Every available MCP server**, enabled or not, with an on/off switch
  (existing `ToggleSwitch`).
- **Baked-in presets**: shipped groups of servers (e.g. a marketing preset =
  Google Workspace + Gmail) that can be applied in one click. The user can
  still toggle individual servers after applying.
- **Add a server**: a form for a new server (name + config), added to the
  list.

That is the whole v1. No per-role, per-agent or per-team lists.

### Discovery

Agents only see what is enabled. The app writes only the enabled servers into
the workspace config, so a disabled server is absent from the agent's tool
list entirely — no filtering at runtime, no "empty" rows.

For "look up what is available without loading it all", a small lookup tool
lets an agent ask which servers are enabled (and, optionally, which exist but
are off) on demand, instead of the whole set being dumped into every turn.

### Storage

**One global store.** The enabled set is a single app-wide list, not per
workspace. The write path is still per directory (each agent's config gets the
enabled servers materialized into it), but there is one source of truth. This
keeps v1 simple; a per-workspace split would be a later change to where the
store lives, not new plumbing.

## Mechanism

MCP is already directory-scoped: `mcp:list` resolves `bot.workspace` or
`chat.workspace`, and `OpenCodeCatalog.mcpServers(directory)` lists that
directory's servers. Each agent already has its own workspace with a
`.opencode/opencode.json` (written by `scaffoldWorkspace`).

OpenCode merges config key-by-key down the directory chain (global →
`opencode.json` → `.opencode/opencode.json`, later wins). So the app writes
the enabled set into `<workspace>/.opencode/opencode.json`'s `mcp` block, and
the user's own servers keep loading from their `opencode.json`.

**Merge, never wipe.** Applying a preset or toggling a switch adds/updates the
app-managed servers and leaves the workspace's other servers alone. Removing a
server from the app removes only app-managed entries.

## Sites

- New: `src/renderer/src/components/settings/mcp-settings.tsx` (the tab).
- New: `src/renderer/src/hooks/use-mcp-servers.ts` (store hook).
- Modified: `src/renderer/src/components/tools/mcp-pane.tsx` (search + the
  same switches, read-only view).
- New types in `src/shared/mcp.ts`; preset data in `app.config.json`.
- Write path: extend the bot workspace scaffold / {@link writeProjectConfig}
  pattern to materialize the `mcp` block.

Reuse checked: `ToggleSwitch` (switches), `AgentPresetPicker` and the module
enable toggles (preset-list shape), `AgentManager` (per-agent editing). None
compose MCP presets yet, so the tab is new; everything inside it reuses
existing pieces.

## Not in v1 (kept for later)

- Per-role, per-agent, per-team MCP lists and the role → agent → team
  inheritance (the marketing-vs-coding split).
- Roles as the source of truth, and role MCP config from a policy server.
- Live inheritance of a role change into existing agents.

## Open questions

1. Does the "available servers" list come from the app's own preset/registry
   (known at build time) or from what each workspace's OpenCode config
   reports? v1 probably needs both: registry for the baked-in names, live
   report for what actually connected.
2. For the lookup tool, does the agent see names only, or names plus a short
   description and the config it would use?
