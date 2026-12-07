# MCP scopes: roles, agents and teams

Status: planned, not started. Builds on the v1 MCP tab
(`docs/ideas/mcp-presets.md`). Goal: a marketing agent gets Google Workspace
and Gmail; a coding agent gets repo/filesystem MCPs, without either scanning the
other's servers. Last updated: 2026-12-07.

## What v1 gives us

The Settings tab owns one **global** list (`Settings.mcpServers`), each server
with `enabled`. The materializer writes the enabled set into every workspace's
`.opencode/opencode.json` `mcp.servers`, on change, at startup and after each
create. A `list` bridge tool lets an agent ask what it has.

That is a single default for everyone. This plan turns it into a default that
roles, agents and teams can narrow or extend.

## The model

The global list becomes the **catalog** (definitions the app knows). Selection
layers over it; a layer never needs to redefine a server, only choose it.

Chain, lowest to highest precedence:

1. **Global default** — `Settings.mcpServers[].enabled` (today's toggles).
2. **Role** — the reusable default. A role carries the servers its agents get.
   This is the reuse point and the future policy-server target.
3. **Agent** — inherits the role and can override individual servers.
4. **Team** — overlays the agents that join it, on top of per-agent overrides.

Resolution for one agent:

```
effective(agent) = merge(global, role.mcp, agent.mcpOverride, team.mcp)
```

Where `merge` is per-server: a higher layer may enable, disable, or replace a
server's definition; a layer that says nothing inherits the layer below.

### "Inherit vs override" must be explicit

An agent that overrides `memory` (off) must not be re-enabled when the role
later turns `memory` on. So a selection is a small record, not a bare list:

```ts
/** One layer's opinion about one server. */
type McpChoice = 'inherit' | 'on' | 'off'

interface McpSelection {
  /** Per-server choice; absent or 'inherit' means take the layer below. */
  choices: Record<string, McpChoice>
  /** Servers this layer adds that the layer below does not define. */
  add?: McpServerConfig[]
}
```

A simple role is `{ choices: { 'google-workspace': 'on', gmail: 'on' } }`.
A coding agent that turns one off is `{ choices: { 'google-workspace': 'off' } }`.

## Where the selection lives

- `AgentRole` (`src/shared/types.ts`) gains `mcp?: McpSelection` beside
  `toolPolicy` and `skillIDs`.
- `AgentProfile` (`src/shared/types.ts`) gains `mcp?: McpSelection` for the
  agent's override.
- `Team` (`src/shared/team-types.ts`) gains `mcp?: McpSelection`.

The Settings tab's global switches stay as the default layer. A role/agent
editor gains a compact MCP block (same list shape, three states instead of two:
Inherit / On / Off).

## Materialization changes

`McpMaterializer` currently applies one global set to every directory. It must
resolve **per workspace** instead:

- **Bot workspace** → `effective(bot)` = global → role(bot.profile.roleID) →
  bot.profile.mcp.
- **Chat workspace** → the union of the participants' effective sets, because a
  chat has one config and several agents. (Open question 1.)
- **Project folder** → the project's active team overlay on top of the members'
  effective sets. (Open question 2.)

The writer (`writeMcpConfig`) does not change: it still merges
`mcp.servers`, preserving anything it does not own. Only the set handed to it
changes.

## Lookup tool

`McpBridge.list` should return the **resolved** set for the session's agent,
not the global enabled list. That means the bridge needs the session's agent or
directory, which the current `DirectoryBridge` does not pass to `tools()`. Two
options: resolve by directory (read the workspace's own `mcp.servers` from
disk, which is already materialized), or extend the bridge to pass the
directory. Reading the materialized config is simpler and answer-what-is-true.

## Slices

1. **Roles first.** Add `McpSelection` to `AgentRole`; resolve global → role for
   bot workspaces; a role editor MCP block. No agent overrides yet.
2. **Agent overrides.** Add `AgentProfile.mcp`; resolution global → role →
   agent; the agent editor block (Inherit / On / Off per server).
3. **Teams.** Add `Team.mcp`; project materialization uses the active team.
4. **Policy server.** Let a role's MCP come from a pushed source; add a
   `source` field to the role selection so a sync can own it without clobbering
   local edits.

## Open questions

1. **Chat with mixed agents.** One workspace config, several agents with
   different sets: union everything, or only the host agent's set? Union is the
   least surprising for tools, but it widens each agent's surface.
2. **Team vs project.** A project can have several teams; does the folder config
   follow the active team (rewritten when the session switches team) or union
   every team in the project?
3. **Definition conflicts.** Two roles define the same server name differently.
   Highest layer wins? Refuse and report? (Current v1 rule: presets preserve an
   existing definition.)
4. **Policy source.** Is a role's `mcp` a plain editable field today that a
   future sync writes, or does it need `source: 'local' | 'policy'` from the
   start so a policy push knows what it owns?
5. **Disabled servers and the catalog.** If a global server is off but a role
   turns it on, does the role win (precedence) or is the global off absolute?
   This plan assumes precedence: the role wins.

## Not in this plan

Changing the v1 tab's global default behaviour, the materializer's merge
semantics, or the presets. This is purely the selection layer on top.
