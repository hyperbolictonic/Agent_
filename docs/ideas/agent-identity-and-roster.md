# Agent identity and roster extraction

Status: planned, not started. Scope: remove two duplicated renderer clusters that
sit under the duplicate-gate budget today and will trip it when the ratchet
tightens. No behaviour change; the only visible output is the same rows, built
once.

Last updated: 2026-12-06.

## Why now

`check-duplicates.mjs` passes at 996 of 1008 accepted lines, but it reports 66
clone regions and two of them are three-way copies of agent-presentation code:

```
schedule-row.tsx:199-207          <->  shell/agents-view.tsx:45-53            (~53 tokens)
schedule-row.tsx:199-207          <->  shell/session-filter-panel.tsx:121-129  (~53 tokens)
shell/agents-view.tsx:45-53       <->  shell/session-filter-panel.tsx:121-129  (~53 tokens)

chat-participants.tsx:74-78       <->  shell/agents-view.tsx:19-23            (~51 tokens)
settings/team-editor.tsx:63-67    <->  shell/agents-view.tsx:19-23            (~51 tokens)
```

Two clusters, two different fixes:

- **A — identity row.** The `AgentAvatar` call plus its name span, written five
  times across four files (the two OpenCode rows are the same block with a badge
  and no icon source; they are not in the gate list yet only because they are one
  token shorter).
- **B — roster selectors.** The three-line `bots` / `agents` /
  `showOpenCodeAgents` store triple, with `chatCandidates(...)` in two of the
  three files.

Reuse was checked before planning: `find-reuse "agent avatar with its name"`
returns `AgentAvatar` and nothing that composes a name with it, so A is a genuine
new primitive. B has no hook today; `use-active-session`, `use-inbox` and
`use-workspace-target` are the existing hook shape to follow.

## Cluster A — one identity row

### Sites

| Site | Wrapper around the block | Name span classes |
|---|---|---|
| `schedules/schedule-row.tsx:198-206` | `<span className="flex min-w-0 flex-wrap items-center gap-2">` | `max-w-32 truncate text-muted-foreground` |
| `shell/agents-view.tsx:45-52` | `SidebarMenuButton` (already `flex`, `gap-2`) | `truncate` |
| `shell/agents-view.tsx:66-70` | `<div className="flex h-8 min-w-0 items-center gap-2 rounded-md px-2 text-sm">` | `truncate` |
| `shell/session-filter-panel.tsx:121-128` | local `Chip` (a `Button size="xs"`, `gap-2`) | `max-w-32 truncate` |
| `shell/session-filter-panel.tsx:137-141` | local `Chip` | `max-w-32 truncate` |

### Shape

New file `src/renderer/src/components/shell/agent-identity.tsx`:

```ts
/** The fields an avatar row needs; a Bot or a ChatCandidate both satisfy it. */
export interface AgentLook {
  name: string
  color: string
  src?: string
  background?: string | null
  badge?: string
}

/**
 * When to use: one agent's avatar and name as a single row, inside a sidebar
 * button, a filter chip or a schedule row. Owns the gap and truncation so the
 * three callers stop re-spelling them.
 */
export function AgentIdentity({ look, nameClassName, className }: {
  look: AgentLook
  /** The only per-site difference: muted in a schedule row, plain in a picker. */
  nameClassName?: string
  className?: string
}): React.JSX.Element
```

It renders one `<span className={cn('flex min-w-0 items-center gap-2', className)}>`
around `<AgentAvatar {...look} />` and `<span className={cn('truncate', nameClassName)}>`.

### Adapters

In `components/shell/chat-candidates.ts`, extract the two inline maps that
`chatCandidates` already builds:

```ts
export function botCandidate(bot: Bot): ChatCandidate       // key, kind, id, name, color, src, background
export function openCodeCandidate(agent: AgentOption): ChatCandidate  // key, kind, id, name, color: OPEN_CODE_COLOR, badge: 'OC'
```

`chatCandidates` then becomes `[...bots.map(botCandidate), ...openCode
agents.map(openCodeCandidate)]`, so the `agentIconFor(bot.avatar)` derivation
exists once instead of five times.

### Per-site replacement

- `schedule-row.tsx` — `RunTarget` bot branch becomes
  `<AgentIdentity look={botCandidate(bot)} nameClassName="max-w-32 text-muted-foreground" className="flex-wrap" />`.
- `agents-view.tsx` — both rows (bot in `SidebarMenuButton`, OpenCode in the
  read-only div) use `botCandidate` / `openCodeCandidate`; the div keeps its row
  chrome.
- `session-filter-panel.tsx` — both chips use the same two adapters; drop
  `max-w-32` into `nameClassName`.

Dead imports to remove with the change (all three files): `AgentAvatar`,
`OPEN_CODE_COLOR` and `agentIconFor` end up unused in every one of them.

### Variant discipline

`nameClassName` is the only styling escape hatch. If a fourth site wants a third
name treatment, stop and reconsider the component rather than adding a second
prop.

## Cluster B — one roster hook

New file `src/renderer/src/hooks/use-agent-roster.ts`:

```ts
/** When to use: read the agent roster once, instead of three store selectors
 *  repeated in every picker. */
export function useAgentRoster(): {
  bots: Bot[]
  agents: AgentOption[]
  showOpenCodeAgents: boolean
}
```

Call sites:

- `shell/agents-view.tsx` — replace the three selector lines (it needs the
  fields separately for the two groups).
- `chat/chat-participants.tsx` — `AddParticipant` builds
  `chatCandidates(roster.bots, roster.agents, roster.showOpenCodeAgents)` and
  filters, exactly as today.
- `settings/team-editor.tsx` — same one-line composition.

One hook, not two: the remaining `chatCandidates(...)` call is a single line and
does not clone. A `useChatCandidates()` wrapper would be a second abstraction for
two call sites, which the repo's reuse rule rejects.

## Sequencing

Two slices, so a visual regression in A reverts without taking B with it.

**Slice 1 — identity (cluster A).**
1. `botCandidate` / `openCodeCandidate` and the `chatCandidates` rewrite.
2. `AgentIdentity` plus its JSDoc.
3. Five sites, one at a time; remove dead imports as each lands.
4. `pnpm run typecheck`, `pnpm exec eslint` on the touched files.
5. `node scripts/anti-slop/check-duplicates.mjs` — the five regions must be gone.
6. `pnpm run gates`, then commit.

**Slice 2 — roster (cluster B).**
1. `useAgentRoster` and three call sites.
2. `pnpm run typecheck`.
3. Shrink the duplicate baseline (below), then `pnpm run gates`, then commit.

## Baseline mechanics

The ratchet is an absolute total and must only ever go down.

Write the real baseline, review the diff, revert if it is wrong. `saveBaseline`
merges per section, so `classLiterals` survives, and `baselineGate` compares
against the existing section, so a growth is refused rather than accepted.

```sh
# 1. Record the new floor on the real file.
node scripts/anti-slop/check-duplicates.mjs --update-baseline

# 2. Review every per-file move before accepting it.
git diff anti-slop.baseline.json

# 3. Revert and fix the debt if anything grew.
git checkout -- anti-slop.baseline.json
```

Rules:

- Never accept a per-file increase, even if the total drops.
- `totalDuplicatedLines` must be lower than the previous value before the file is
  committed.
- The `baseline-growth` gate checks this file; a shrink passes it by design.

**Do not snapshot to a temp path and copy it back.** `--baseline` is a read path
for CI or a custom baseline, not a staging area. A fresh temp file has no
previous section, so both guards go quiet, and copying it over the real file
drops every other gate's section. That is how `classLiterals` was lost once;
kit 0.7.12 adds `--dry-run`, which prints the delta and writes nothing.

## Gates and docs the change must satisfy

- **docs gate** — every new export (`AgentIdentity`, `AgentLook`,
  `botCandidate`, `openCodeCandidate`, `useAgentRoster`) needs a `/** ... */`
  one-liner; `pnpm run gates` regenerates `docs/COMPONENT_INDEX.md` and its
  digest.
- **class-families** — extraction only removes occurrences; if the new component
  introduces one, it is the first occurrence and stays under the 3× threshold.
- **class-literals** — `AgentIdentity` adds one literal; the five call sites lose
  theirs.
- **surfaces / imports** — no new surface, no new cross-boundary import
  (`shell/` → `chat-candidates` is already same-layer).
- **reuse-scope** — `node scripts/anti-slop/reuse-scope.mjs --base HEAD` after the
  gates, per the repo checklist.

## Verification

- `pnpm run gates` → 14 gates.
- `pnpm exec vitest run` → 541 tests, unchanged (presentation only). Add one unit
  test for `botCandidate` / `openCodeCandidate` since they are now exported pure
  functions and the file has no tests.
- `node scripts/anti-slop/check-duplicates.mjs` → total at or below ~980, with
  the five regions absent.
- Visual: schedules list agent row, agents sidebar (both groups), session filter
  chips. Check long names truncate and the avatar-to-name gap is unchanged
  inside `Chip` and `SidebarMenuButton` (the identity span now supplies the gap
  the parent used to). DOM check by the builder; one screenshot per surface to
  `ui-critic` only if spacing looks off, per the light-path rule.

## Risks

- **Gap math.** `SidebarMenuButton` and `Chip` already set `gap-2`; the identity
  span becomes their only child, so the visual gap should be identical but must
  be checked, not assumed.
- **Truncation.** `max-w-32` moves from the span into a prop; a missed site
  widens the row.
- **Variant creep** in `nameClassName` (see above).
- **Wrong baseline edit.** The only safe edit is the three-step shrink; a
  hand-edited total that hides a grown file defeats the gate.

## Out of scope

- The `Facet` + "All" chip pair repeated in `session-filter-panel.tsx:72-78` and
  `109-115` (~67 tokens). Same file, different block; fold it into `Facet` later
  if that panel is touched again.
- `chat-participants.tsx` roster rows adopting `AgentIdentity` — do it once A
  lands and the component is proven, not as part of this pass.
- Any change under `components/ui/` (gate-exempt, reviewer-visible).

## Acceptance criteria

- The five identity sites render through `AgentIdentity`; no `AgentAvatar` call
  remains outside `agents/` chrome that composes a name.
- `agents-view`, `chat-participants` and `team-editor` read the roster through
  `useAgentRoster`.
- `check-duplicates` reports none of the five regions, total strictly below 1008
  and the baseline updated to the new floor with no per-file increase.
- 14 gates, 541+ tests, clean typecheck, clean `git status` after the second
  commit.
