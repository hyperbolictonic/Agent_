# Agent_

A local-first desktop agent. Chat is the interface, OpenCode is the harness, and
shadcn/ui is the surface. The product is **Agent_** (Agent Underscore); the npm
package and the on-disk data folder keep their original `bot-factory` names so
existing bots, chats, teams and settings survive the rename.

![Agent_ with the view nav, session list, and the mascot empty state](docs/app-screenshot.png)

**Early development.** Everything described below runs, and the Windows installer
builds, but the product is still being shaped: features land, get reconsidered,
and are sometimes removed. It is past the experimental stage — the architecture,
the gates and the tests are deliberate — but not yet something to depend on.

## What works

- Electron + React + TypeScript + Tailwind v4 + shadcn/ui.
- Connects to the OpenCode service (discover or spawn) and reuses the existing
  provider credentials.
- Each bot and chat gets an app-managed workspace. By default they live under
  `Documents/Agent_` (`agents/` and `chats/`), and each is initialized as its own
  Git worktree so OpenCode can undo file changes. **Settings → General** changes
  the parent folder for new workspaces; **New session** can put one chat's
  workspace in another folder. Existing workspaces keep their stored paths.
- Session list, create, rename, delete, and model/agent pickers.
- Streaming chat with markdown, reasoning traces, and tool traces.
- Tool output collapses into a trace and mirrors in the Activity panel in column 3.
- The sidebar is resizable: drag its right edge to give the view room, or
  double-click the edge to reset. Scrollbars are slim and themed.
- Approval prompts for `ask` permissions: Allow, Always, Deny, with recovery
  after a reload and auto-reject on interrupt.
- VS Code-style view nav (Sessions, Projects, Agents), Agents manager,
  collapsible sidebar, and a resizable tool panel with Explorer, Activity,
  Terminal, MCP, and Browser.
- Labels, modules, and module toggles: `app.config.json` holds every user-facing
  string; **Settings → Modules** turns optional panels on and off and persists
  the choice to `userData/settings.json`.
- Settings pane in the main column: a rail with General, Agents, and Modules;
  Agents expands in place to Roles, Avatars, Teams, and Projects. The cog sits at
  the bottom of the view nav. Opening Settings collapses the view sidebar so the
  pane gets the full width; closing Settings restores the sidebar.
- Roles are reusable defaults: name, icon role, standing instructions, and
  default tool permissions. Roles are starting points, not caps — agents can
  combine roles and add tools. The Roles page is a card grid with a **New role**
  card first; search and an All/Built-in/Custom filter narrow the grid, selecting
  a role swaps the panel to its editor with a back control, and a naming dialog
  creates a role before the editor opens. Unsaved edits ask before they are
  discarded. Avatars enables or disables icon styles and picks the default style
  and background; the **Agent_** bot crew is the default of the 16 styles, agents
  without an avatar use the Agent_ mascot, and avatars otherwise default to a
  transparent background. Individual agents can override the background in their
  avatar picker.
- Agents view as the per-agent manager: create, name, and personalize agents,
  choose an icon style/role and background, and inspect the workspace. OpenCode
  agents appear read-only.
- Agent setup: each agent takes a **base role** (instructions + tool defaults),
  names a **free model** and a **paid model**, adds **skills** (web research,
  browser, image generation, code review, shell tasks), and carries a
  **definition**: routing line, persona, method, output contract, and an optional
  step budget. The role's allow/ask/deny tool policy is written into every chat
  subagent as OpenCode `permissions`.
  Settings → General sets the global defaults used when an agent names no model.
- One **New session** action with one roster. Choose a single agent and start: a
  plain session in its workspace. Choose several (yours and OpenCode's) and the
  same conversation becomes a chat: it gets its own workspace with an `AGENTS.md`
  brief and a `mode: subagent` file per app agent, so mentioning a participant
  hands them the work and their result comes back in the thread. In the composer,
  typing `@` lists the chat's participants and completes the handle with the
  arrow keys, Enter or Tab. Typing `#` lists every session (current project first)
  and filters as you type; a message that starts with `#session` is sent to that
  session instead, queued behind its current turn. Typing `/` lists commands:
  `/tell <session> <message>` routes like `#`, `/link <session>` links a session
  to the chat (with a queue/steer toggle), `/fork` branches the linked session
  and links the copy, `/handoff <project> <goal>` creates a session in that
  project, writes its `HANDOFF.md` brief and links it (name a team after the
  project when it has teams; one handoff per project at a time), and `/stop`,
  `/new`, `/rename <title>` and `/review` act on the active session. A `#` that
  matches nothing stays literal text.
- The first of your agents in the roster hosts the conversation (marked **Host**),
  owning the workspace and starting the session. At least one of your agents is
  required; OpenCode-only rosters need a host from your side.
- Spend is per participant: each app agent in the roster carries its own free/paid
  toggle in session settings, and each row shows the model that slot resolves to.
- Teams: Settings → Agents → Teams defines a named roster plus a brief, mixing
  your agents and OpenCode agents. In New session, choosing one or more teams
  merges their rosters and writes each brief into the chat's `AGENTS.md` under
  its own heading; a team always opens a chat, so even a one-person team keeps
  its brief. Any chat can be saved back as a team from its header, prefilled with
  that roster and brief, and a running chat's roster can add or remove people.
  The host stays because it owns the session; every other member can go.
  The header also remembers which teams seeded the chat, and renaming or deleting
  the session keeps the chat record and workspace in step.
- The top bar belongs to the chat column and stops at the tool panel. Its cog
  (with a label tooltip) opens session settings: one aligned row per participant
  under a fixed Participant / Model / Reasoning / Status column bar, each row
  carrying its avatar, handle, model and reasoning controls, Host badge, model
  slot and remove button, plus **Add participant** and **Save as team**. The panel
  eases open and pushes the chat down; the transcript eases into a slight blur
  while it is open, so the panel reads as the focused task and the composer stays
  crisp. Its contents mount once it is fully open and unmount as it closes. Escape
  closes it, and so does leaving or deleting the session it belongs to. A
  single-agent session shows its agent as the one participant; adding another
  gives the session its own workspace, moves the live conversation there and
  records the roster, so every session is configured the same way. Files the
  agent already created in its own workspace stay there. Project sessions edit
  their roster too — new participants get a managed agent file, removals leave
  the project's pool alone, and a later project change no longer overwrites that
  session's roster.
- Projects view: a dedicated nav entry lists project folders with their sessions
  nested underneath. **New project** creates a Git-ready folder under the
  workspace or adopts an existing one, the row menu manages a project in Settings
  or deletes its record, and empty projects stay visible with a “No sessions
  yet” state. Clicking a nested session opens it without leaving the project
  tree. Projects are also editable in **Settings → Agents → Projects**. A project
  holds one or more teams: all team agents share the project's agent pool, and
  each session picks one team. An OpenCode per-session instruction scopes it to
  that team's handles, so concurrent sessions can use different rosters at the
  same project root. New session can start in a project, and any session's menu
  can move it into one without losing the transcript. Deleting a project removes
  its record and managed files, never the folder.
- Sessions view: one flat list across agents and projects. Sessions that belong
  to a project show its name in small print under the title. The filter icon
  opens a faceted panel for status (running, needs attention, unread), any number
  of projects, and any number of agents; search stays its own control. The sort
  menu offers **Recent** (finished runs first, with active sessions pinned),
  **Project** (project recency, then session recency), **A–Z**, and **Z–A**.
  Ready work lives in the filter facets rather than in sort, because it overlaps
  almost entirely with Recent. Rows show one priority mark: a chat-bubble
  question when an answer is needed, a red X for failure, a spinning loader
  while working, or a ringed dot when a background run is ready to review.
  Ready and question rows also show a small Review/Answer action so returning is
  one click; completed work still stays below the session being viewed. Active
  and running sessions float to the top while several sessions keep working
  without tabs.
- Column 1 is headed by the active view's name (Sessions, Projects, Agents)
  instead of an agent summary. Column 2 shows **Project / Session** for
  project sessions and the session title alone otherwise. Assistant messages
  carry the speaking agent's avatar and name once per consecutive group, with a
  group-level timestamp; user messages keep their bubble. A polite live region
  announces pending approvals.
- Column edges: each side column ends in one shared edge primitive — a drag
  line with a coral grip, plus a small filing tab with a shadow. Column 1's tab
  hides/restores the navigation column; column 3's tab does the same for the
  tools column. Both remain available when their column is collapsed. Drag,
  double-click reset, arrow/Home/End resize, and keyboard focus work on both;
  width and open state persist for both. Collapsing eases over the same 200ms
  linear curve on both columns, with each tab riding its column's edge the whole
  way. The tab sits below each column's header so it does not read as a tool tab
  or a top-bar button.
- Explorer lives in the right tool panel and follows the active session, so the
  file tree stays visible beside the chat: a plain session browses its agent
  workspace, while a chat browses the chat's own workspace, including its
  `AGENTS.md` and the generated `.opencode/agents/*.md` files. Its **Changed**
  view lists git's uncommitted files with status marks, and the viewer switches
  between **Code** and the file's working-tree **Diff**. When the column is too
  narrow for both, the tree and viewer stack and their divider drags (double-click
  resets it) like the column edges.
- Viewers follow the file kind: images, video and audio stream from the
  workspace (`agent-file://`) into native players, CSV/TSV open as a table with a
  **Text** switch, and Markdown/code keep their rendered and highlighted views.
  The wrapper primitives take overlay and toolbar slots, so image annotation or
  segmentation can be added without changing the viewer dispatcher. The same
  wrappers appear inline in chat when a reply changes a media file.
- Agent presets: Planner, Code reviewer, and Writer seed a new agent's
  standing instructions in its `AGENTS.md`.
- OpenCode agents appear in the Agents manager, session filter, and new-session
  picker with an `OC` avatar badge; **Settings → General** toggles their
  visibility. They are read-only identities, not app-managed workspaces.
- Pure reducer and event-normalizer tests with Vitest.

## Quick start

Requires Node 22+, pnpm 11, and an OpenCode installation with a configured provider.

```sh
pnpm install
pnpm dev
```

## Scripts

Scripts fall into three groups: the app's own commands, the gates that come from
the anti-slop kit, and the gates this project writes on top of it. The split
matters when one fails — a kit gate is upgraded, not patched here.

### App

| Script           | Purpose                                 |
| ---------------- | --------------------------------------- |
| `pnpm dev`       | Electron + Vite dev with HMR            |
| `pnpm build`     | Typecheck + production build            |
| `pnpm build:win` | Windows installer                       |
| `pnpm test`      | Vitest, after the IPC and surface gates |
| `pnpm typecheck` | Main and renderer types                 |
| `pnpm lint`      | ESLint                                  |

### Gates from the anti-slop kit

[anti-slop](https://github.com/hyperbolictonic/opencode-anti-slop) is a separate
project: deterministic gates for the ways an AI coding agent re-implements what
already exists. It is vendored under `scripts/anti-slop/` and upgraded as a unit,
so a local fix to one of these scripts is undone by the next upgrade — report it
upstream instead.

| Script                             | Purpose                                                   |
| ---------------------------------- | --------------------------------------------------------- |
| `pnpm gates`                       | Every gate in one run, which is what the hook and CI call |
| `pnpm check:modularity`            | File, function, and class size budgets                    |
| `pnpm check:imports`               | Import direction across layers, and cycles                |
| `pnpm check:docs`                  | Exported-symbol documentation                             |
| `pnpm check:class-literals`        | Repeated className literals                               |
| `pnpm check:dupes`                 | Duplicate code against a baseline                         |
| `pnpm check:surfaces`              | One user-facing surface per capability                    |
| `pnpm check:surfaces --candidates` | Advisory candidate discovery                              |
| `pnpm find:surface "job"`          | Rank surfaces before building another                     |
| `pnpm reuse "job"`                 | Semantic search for something that already does the job   |
| `pnpm reuse:scope`                 | Reuse prompt for the current diff                         |
| `pnpm index:components`            | Regenerate `docs/COMPONENT_INDEX.md`                      |
| `pnpm upgrade:check`               | Compare the vendored kit with npm                         |

### Gates this project adds

These live in `scripts/checks/` and are written against the kit's helpers. The
three marked blocking are registered in `anti-slop.config.json`, so `pnpm gates`
runs them; `check:ipc` runs as part of `pnpm test`.

| Script                      | Purpose                                                          |
| --------------------------- | ---------------------------------------------------------------- |
| `pnpm check:doc-hygiene`    | No real email or home path in published prose (blocking)         |
| `pnpm check:ui-contract`    | Every modal declares the shell it uses (blocking)                |
| `pnpm check:class-families` | className drift across opacity variants (blocking)               |
| `pnpm check:ipc`            | Every channel the renderer invokes is registered, and vice versa |
| `pnpm check:jsx-skeletons`  | Shared JSX skeletons across pages (advisory)                     |

The git hook runs `pnpm gates` on the staged tree; CI runs it on the whole tree.

## Architecture

The main process owns the OpenCode lifecycle and the only SSE connection. The
preload exposes a narrow `window.api`. The renderer never sees OpenCode types or
HTTP.

- `src/main/opencode/` — port, supervisor, adapter, normalizers.
- `src/main/ipc/` — thin, zod-validated handlers.
- `src/main/computer/` — `ComputerProvider` seam; v1 is the workspace only.
- `src/shared/` — contracts, events, and types.
- `src/renderer/` — feature components and a Zustand store.

See `docs/PLAN.md` for the full plan and `docs/COMPONENT_INDEX.md` for the
generated component inventory.

## Configuration

- `app.config.json` is the only source of user-facing labels. Rename anything
  there — including `app.name` — without touching code. Removing a key used by
  the UI is a compile error, not a blank string. The default workspace folder is
  `Documents/<app.name>`, so a white-label build follows the renamed app unless
  Settings pins a folder.
- The same file can set build defaults under `"modules"` (for example
  `{ "browser": false }`).
- User toggles live in `userData/settings.json` and take precedence over build
  defaults. Required modules ignore both. The UI for this is the cog →
  **Settings → Modules**.
- Plugins are compiled in: add a `PluginDefinition` under
  `src/renderer/src/plugins/` and register it in `plugins/index.ts`. Runtime
  plugin loading is out of scope.

### Agent presets

A module can contribute agent presets through `contributes.agentPresets`. The
create-agent dialog offers them alongside **Blank**; the chosen preset's standing
instructions are written into the new agent's `AGENTS.md` above the standard
working rules.

![Create agent dialog with preset choices](docs/agent-presets.png)

## Design rules

Ports and adapters, one source of truth per state, a pure event reducer, thin
IPC, feature public surfaces, and no speculative abstraction. The
[anti-slop](https://github.com/hyperbolictonic/opencode-anti-slop) gates enforce
import direction, modularity, docs, duplicates, encoding, and one user-facing
surface per capability (`docs/SURFACES.md`); `scripts/checks/` adds the rules that
only make sense here, such as the IPC seam and the dialog chrome contract.

## Status

Early development. The v1 vertical slice works and the Windows installer builds:
chat, streaming, reasoning, tools, approvals, sessions, workspace files, and a
packaged app. It is past the experimental stage — the architecture, the gates and
the tests are deliberate — but interfaces and stored data still change, so expect
to revisit anything built against it. The next planned experiment is the
[multi-harness orchestrator](docs/ideas/harness-orchestrator-roadmap.md); the
Hypagon Gateway adapter remains deferred.

## License

MIT — see [LICENSE](LICENSE).
