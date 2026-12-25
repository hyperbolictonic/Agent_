# Bot Factory — Implementation Plan

Status: v1 vertical slice implemented and verified. Phases 0–5 are complete for
Windows; the installer is unsigned. The Hypagon Gateway adapter remains
deferred. The next planned experiment is the
[multi-harness orchestrator](ideas/harness-orchestrator-roadmap.md). Last verified: 2026-11-25.

## 1. What we are building

A desktop, Grok-Bot-style agent application. Chat is the primary interface, but
the assistant is a real agent with a persistent workspace, tools, and approvals.
Electron is the shell; OpenCode is the agent harness (sessions, models, tools,
permissions, MCP, events).

The first release is a **chat-first vertical slice**: one bot, many sessions,
streaming replies, live tool activity, approval prompts, and model/agent
selection. The bot's computer in v1 is the app-managed workspace (files + shell
through OpenCode). The Hypagon Gateway and browser control are a later adapter
behind a seam we define now, not code we ship now.

### Non-goals for v1

- Browser automation, CDP, or the Hypagon Gateway.
- Cloud VMs or remote execution.
- Multiple bots, routines, marketplace.
- Multi-user accounts, sync, or a server deployment.
- Voice, mobile, or app-side file editing.

## 2. Locked decisions

| Decision        | Choice                                     | Consequence                                                        |
| --------------- | ------------------------------------------ | ------------------------------------------------------------------ |
| v1 scope        | Chat-first vertical slice                  | Prove Electron → OpenCode → SSE before adding product surface      |
| Bot computer    | App-managed workspace per bot              | Safe default, no accidental edits to user projects                 |
| Integration     | Spawn/attach `opencode serve`, HTTP + SSE  | Process isolation, crash recovery, reuses user providers/auth      |
| Layout          | Multi-pane desktop                         | View nav + panel + chat + tool panel                               |
| UI system       | shadcn/ui + AI Elements + Tailwind v4      | Chat primitives are already composed for agent UIs                 |
| Computer layer  | Local workspace now; Hypagon Gateway later | One `ComputerProvider` implementation in v1, no gateway code       |
| Design pattern  | Ports and adapters + feature modules       | Dependencies point inward; adapters swap without touching UI       |
| Package manager | pnpm 11                                    | Matches the gateway repo; `allowBuilds` covers electron-winstaller |

## 3. Architecture

```
┌──────────────────────────── Electron main ────────────────────────────┐
│                                                                       │
│  composition.ts            OpenCodeAdapter          EventBridge      │
│  (only wiring point)       - discover/spawn serve   - one SSE conn    │
│                            - health + restart       - normalize       │
│                            - auth headers           - fan-out         │
│                                                                       │
│  BotRegistry               ComputerProvider         IpcRouter         │
│  - bots/*/bot.json         - workspace (v1)         - zod validated   │
│  - settings                - gateway (later)        - thin handlers   │
│                                                                       │
└───────────────▲──────────────────────────────────┬────────────────────┘
                │ typed IPC (invoke)               │ app:event stream
┌───────────────┴──────────────────────────────────▼────────────────────┐
│  Preload (contextBridge, sandboxed) — no raw ipcRenderer, no Node     │
└───────────────▲──────────────────────────────────┬────────────────────┘
                │                                  │
┌───────────────┴──────────────────────────────────▼────────────────────┐
│  Renderer (React + TS + Vite)                                         │
│  Rail │ Sidebar │ Chat (AI Elements) │ Tool panel                     │
│  Feature stores ← normalized events; no HTTP, no OpenCode types       │
└───────────────────────────────────────────────────────────────────────┘
```

Rules:

- The renderer never speaks HTTP to OpenCode and never sees the server token.
- Every IPC payload is validated in main with zod.
- `contextIsolation: true`, `sandbox: true`, `nodeIntegration: false`.
- The SSE connection lives in main, so renderer reloads do not drop runs.
- Only one SSE subscriber in the app; fan-out happens in main.

## 3.1 Design rules (non-negotiable)

These exist to keep the app extensible without becoming spaghetti. They are
reviewed in PRs and enforced where the anti-slop gates can express them.

1. **Dependency direction.** `shared` imports nothing. `main`, `preload`, and
   `renderer` may import `shared`. No other cross-boundary imports.
2. **Ports and adapters.** Anything external (OpenCode, disk, clock, ids,
   computer) sits behind an interface owned by the domain. Concrete adapters are
   constructed only at the composition root. No service imports a singleton
   adapter directly.
3. **One source of truth.**
   - OpenCode owns sessions, messages, and tool runs.
   - The app owns the bot registry and settings.
   - The renderer owns ephemeral UI state (open pane, draft, scroll position).
     Never mirror the same data in two stores.
4. **Pure event reducer.** `applyEvent(state, event) → state` is pure, with no
   Electron, IPC, or network. It is unit-tested against recorded event fixtures.
5. **Thin IPC.** Handlers validate input and call a service. No business logic,
   no fetch loops, no shape transformations in `ipc/`.
6. **Feature modules, not type-layer dumps.** Each feature exposes one
   `index.ts`; deep imports across features are banned. Shared primitives live in
   `shared/` or `components/ui/`.
7. **Composition root.** `src/main/composition.ts` is the only place that
   constructs adapters and wires services. `src/main/index.ts` only starts the
   app and opens a window.
8. **Explicit errors and cancellation.** Every async boundary accepts an
   `AbortSignal`. Failures return a typed error; no empty catches, no swallowed
   promises.
9. **Budgets.** Anti-slop `maxFileLines` / `maxFunctionLines` apply. If a file
   needs an exception, move a seam; do not raise the budget.
10. **No speculative abstraction.** Add an interface only for a real seam
    (OpenCode, computer, storage) or a second implementation. Everything else
    stays concrete until a second caller exists.

Allowed imports:

| From \ To  | shared | main | preload | renderer |
| ---------- | ------ | ---- | ------- | -------- |
| `shared`   | —      | no   | no      | no       |
| `main`     | yes    | yes  | no      | no       |
| `preload`  | yes    | no   | yes     | no       |
| `renderer` | yes    | no   | no      | yes      |

Anti-patterns this forbids:

- A global event bus that every module subscribes to.
- The renderer importing OpenCode response types.
- Business logic in IPC handlers or React effects.
- A single god store holding bots, sessions, messages, UI, and connection state.
- Copying messages into an app database while OpenCode also stores them.
- "Just in case" interfaces with one imaginary implementation.

## 4. Proposed repository layout

```
bot_factory_electron/
  docs/
    PLAN.md
    COMPONENT_INDEX.md          generated by anti-slop
    COMPONENT_INDEX.digest.md   loaded into sessions
  src/
    main/
      index.ts                  lifecycle + window only
      composition.ts            the only wiring point
      bots/
        registry.ts
        workspace.ts
      computer/
        provider.ts             ComputerProvider port
        workspace-provider.ts   v1 implementation
      ipc/
        router.ts
        require-bot.ts
        handlers/
          app.ts
          sessions.ts
          permissions.ts
          workspace.ts
      opencode/
        port.ts                 OpenCodePort interface
        supervisor.ts           event loop + reconnect + backoff
        adapter/
          index.ts              composes the adapter
          connection.ts         discover/spawn + auth
          catalog.ts            models + agents
          sessions.ts           sessions + prompts
          permissions.ts        approvals
          events.ts             SSE → app events
        normalize/
          index.ts
          types.ts              raw OpenCode shapes
          content.ts            tool content → text
          session.ts            persisted messages → turns
          event.ts              live events → app events
      storage/
        json-store.ts
    preload/
      index.ts                  contextBridge surface
    renderer/
      src/
        App.tsx
        components/
          shell/                sidebar, topbar, status, model picker
            index.ts            public surface
          chat/                 thread, composer, approval card, turn view
            index.ts            public surface
          activity/             activity list, files list, tabs
            index.ts            public surface
          ui/                   shadcn base (vendored, whitelisted)
        stores/
          app-store.ts          Zustand store
          event-reducer.ts      pure event reducer + tests
        lib/                    renderer-only helpers
    shared/
      api.ts                    DesktopApi IPC surface
      contracts.ts              zod schemas for IPC
      events.ts                 AppEvent union
      types.ts                  Bot, SessionSummary, ChatTurn, Part
  scripts/anti-slop/            installed
  .opencode/                    installed kit
  .agents/skills/shadcn/        installed shadcn skill
  opencode.json                 installed kit config
```

`src/shared` is the only code imported by both sides. It must stay
dependency-free (types, zod schemas, pure helpers).

The OpenCode port is deliberately small:

```ts
// src/main/opencode/port.ts
export interface OpenCodePort {
  status(): Promise<ServerStatus>
  models(directory: string): Promise<ModelOption[]>
  agents(directory: string): Promise<AgentOption[]>
  sessions(directory: string): Promise<SessionSummary[]>
  createSession(input: CreateSessionRequest): Promise<SessionSummary>
  messages(sessionID: string): Promise<ChatTurn[]>
  prompt(sessionID: string, text: string): Promise<void>
  interrupt(sessionID: string): Promise<void>
  setModel(sessionID: string, model: ModelRef): Promise<void>
  setAgent(sessionID: string, agent: string): Promise<void>
  removeSession(sessionID: string): Promise<void>
  replyPermission(
    sessionID: string,
    requestID: string,
    decision: 'once' | 'always' | 'reject'
  ): Promise<void>
  events(signal: AbortSignal): AsyncIterable<AppEvent>
}
```

The adapter owns all HTTP shapes. `normalize/` maps them to `AppEvent`. The
renderer only ever sees `AppEvent`.

## 5. OpenCode integration

### 5.1 Server lifecycle

- **Discovery first.** Try `Service.discover()` from `@opencode/client/service`.
  If a compatible service exists, attach to it.
- **Spawn on demand.** Otherwise start a dedicated `opencode serve` bound to
  `127.0.0.1` on a free port, and keep the child handle in main.
- **Version gate.** The CLI is `2.0.32`, but the running service is `2.3.0`.
  `@opencode/client@2.4.1` worked against it in Phase 0. Pin the client to
  `2.4.x` and verify against the service at startup; do not assume the CLI
  version equals the service version.
- **Health.** Poll `GET /api/info`; expose `connected | starting | degraded`.
  On failure, restart the child and re-hydrate.
- **Auth.** Read the token exactly the way the CLI does
  (`Service.headers(endpoint)`), or capture the URL/token printed by a spawned
  `opencode serve`. Never construct an unauthenticated client.

### 5.2 Endpoints used in v1

| Feature      | Endpoint                                                         |
| ------------ | ---------------------------------------------------------------- |
| Server info  | `GET /api/info`                                                  |
| Models       | `GET /api/model`                                                 |
| Agents       | `GET /api/agent`                                                 |
| Sessions     | `GET/POST /api/session`, `PATCH/DELETE /api/session/{id}`        |
| Messages     | `GET /api/session/{id}/message`                                  |
| Send         | `POST /api/session/{id}/prompt`                                  |
| Interrupt    | `POST /api/session/{id}/interrupt`                               |
| Model switch | `POST /api/session/{id}/model`                                   |
| Agent switch | `POST /api/session/{id}/agent`                                   |
| Events       | `GET /api/event` (SSE)                                           |
| Approvals    | `GET /api/session/{id}/permission`, `POST .../{requestID}/reply` |

### 5.3 Event mapping

Subscribe once, normalize to app events, then fan out.

| OpenCode event                                           | App effect                                              |
| -------------------------------------------------------- | ------------------------------------------------------- |
| `session.text.delta`                                     | append to text part by `assistantMessageID` + `ordinal` |
| `session.reasoning.delta`                                | append to reasoning part, collapsed by default          |
| `session.tool.input.started/delta/ended`                 | create/stream a tool part                               |
| `session.tool.called`                                    | tool part → running                                     |
| `session.tool.success/failed`                            | tool part → completed/error; hydrate output             |
| `session.tool.progress`                                  | update tool metadata                                    |
| `permission.asked`                                       | approval part + modal                                   |
| `permission.replied`                                     | resolve approval part                                   |
| `session.execution.started/succeeded/failed/interrupted` | run status; **completion signal**                       |
| `session.step.*`                                         | step boundaries; optional Plan/Task rendering           |
| `session.idle`                                           | fallback only; it did not fire in the Phase 0 spike     |
| `session.updated/renamed/deleted`                        | sidebar refresh                                         |

### 5.4 Two correctness traps

1. **Hydrate/subscribe race.** SSE is live-only with no replay. Order must be:
   subscribe and buffer → fetch messages → apply snapshot → replay buffer,
   discarding events older than the snapshot. Otherwise deltas are lost or
   duplicated.
2. **Approvals must never hang.** `permission.asked` blocks the run. If the
   renderer is closed or the modal is dismissed without a reply, the session
   stalls. Main keeps pending approvals, surfaces them on relaunch, and
   auto-rejects on interrupt.

Reconnect is a full re-hydrate plus a fresh subscription, not a resume.

## 6. The computer layer — one seam now, adapters later

v1 ships exactly one computer: the app-managed workspace. The agent gets files
and shell through OpenCode, inside `bots/<id>/home/`. No browser automation, no
gateway dependency, no CDP.

We still define the seam, because this is the part most likely to become
spaghetti later:

```ts
// src/main/computer/provider.ts
export interface ComputerProvider {
  readonly id: string
  capabilities(): Promise<ComputerCapabilities>
  files: FileCapability
  shell: ShellCapability
}
```

Rules:

- v1 implements only `WorkspaceProvider`.
- The interface depends only on `shared` types.
- Services receive a `ComputerProvider` by constructor injection. No service
  imports `WorkspaceProvider` directly.
- Adding browser support later means adding `browser?: BrowserCapability` and a
  `GatewayProvider`. It must not require edits to chat, IPC, or UI code.
- Do not add unused fields "for the future". The browser capability lands with
  its adapter, not before.

### Later: Hypagon Gateway

The gateway is a separate Electron app exposing CDP browser control, HIL, memory,
and REST/MCP on `127.0.0.1:4111`. Intended integration when we get there:

- Register `hb-browser` / `hb-wrap` as MCP servers in the bot's
  `opencode.json`, so browser tools arrive through OpenCode's tool system.
- Detect health, show a status badge, and degrade to chat-only when absent.
- Prefer the gateway's Chromium over attaching to the user's Chrome. A direct
  Chrome connector is a CDP client against `--remote-debugging-port`; it needs
  explicit user opt-in and stays a later provider.
- The gateway's memory stays local to the gateway; a remote backup is optional
  and configured on the gateway side. This app reads through the gateway API
  rather than writing to its database directly.
- When the gateway's components become importable, add
  `EmbeddedGatewayProvider` behind the same interface.

The computer story stays additive: one adapter and one capability, never a second
architecture.

## 7. Workspaces

App records stay in the pinned userData folder; workspaces live in a separate
parent so they are visible to the user and safe to back up.

```
%APPDATA%/bot-factory/
  bots/bots.json             agent records
  chats/chats.json           chat records
  teams.json, roles.json, settings.json

Documents/<app name>/         default parent; Settings can change it
  agents/<slug>-<id>/         agent workspace (OpenCode location.directory)
    AGENTS.md
    .gitignore                .opencode/
    .git/                     OpenCode snapshots + undo
    .opencode/
      opencode.json
      agents/assistant.md
    notes/
    downloads/
    outputs/
  chats/<slug>-<id>/          chat workspace
    AGENTS.md
    .opencode/agents/<handle>.md
```

Each new workspace is a Git worktree (`git init`, no app commits) because
OpenCode's file undo requires Git; its own snapshots live in OpenCode's data
folder. A workspace created inside another repository is added to that repo's
`.gitignore`, so the parent stays clean while the nested workspace still has its
own Git history for undo.

Settings → General changes the parent for new agents and chats. New session can
override the parent for one chat. Existing records keep their stored absolute
`workspace` paths, so nothing moves or is lost. A future Project keeps its repo
at the project root and uses that root as the session workspace.

Starter agent (generated, then user-editable):

```md
---
description: General-purpose desktop assistant with a local workspace.
mode: primary
permissions:
  - { action: read, resource: '*', effect: allow }
  - { action: glob, resource: '*', effect: allow }
  - { action: grep, resource: '*', effect: allow }
  - { action: webfetch, resource: '*', effect: allow }
  - { action: websearch, resource: '*', effect: allow }
  - { action: edit, resource: '*', effect: ask }
  - { action: shell, resource: '*', effect: ask }
  - { action: external_directory, resource: '*', effect: ask }
---

You are the user's desktop assistant. Work inside your workspace. Ask before
changing files or running commands. Report what you did and where the result is.
```

## 8. Projects

A project is a user folder that stays a normal repo. The app stores a `Project`
record (name, absolute folder, brief, attached teams, union roster) in
`userData/projects.json`; it never moves or deletes the folder.

- Project sessions run at the project root, so files, `.git`, and `.gitignore`
  stay where they are.
- A project can hold several teams. Every team agent is written into one shared
  `.opencode/agents` pool with stable handles, and the managed `AGENTS.md` block
  lists each team with its brief and roster while preserving existing project
  instructions.
- Each session picks one team. The app writes a per-session OpenCode instruction
  naming the active team and its handles, so concurrent sessions at the same root
  can use different rosters without overwriting the project files.
- Generated `.opencode/agents/*.md` files carry a managed marker. The app refuses
  to overwrite an unmanaged agent file with the same handle.
- New session selects a project and one of its teams; the roster is read-only
  because the team owns it. Settings → Agents → Projects edits the name, brief,
  folder (fixed after creation), and attached teams. A project can also be
  created from the Projects view, which manages or deletes projects from a row
  menu.
- Moving a session uses OpenCode's native `session.move`; the transcript and
  session ID stay, the chat record is rebound to the selected team, and the old
  workspace is kept.
- Deleting a chat in a project removes only its record. Deleting a project is
  blocked while chats reference it; after that it removes the managed block and
  managed agents, never the folder.

Not yet: changing a project folder, refreshing a running session's instruction
when its team brief or roster changes, and workspace migration.

## 9. UI plan

### Shell

- Far left: an always-visible view nav (VS Code style) switching the panel
  between **Sessions**, **Projects**, and **Agents**, with a settings cog and the
  connection dot at the bottom.
- Left: collapsible `Sidebar` panel headed by the active view's icon and name
  (**Sessions**, **Projects**, **Agents**), not an agent summary.
  **Sessions** is one flat list across agents and projects. Sessions that belong
  to a project show its name in small print under the title. The filter icon
  opens a faceted panel for status (running, needs attention, unread), any number
  of projects, and any number of agents; search stays its own control. The sort
  menu offers Recent (finished runs first, active sessions pinned), Project
  (project recency, then session recency), A–Z, and Z–A. Ready work is a facet,
  not a sort, because it overlaps with Recent. Rows show one priority mark: a
  chat-bubble question when an answer is needed, a red X for failure, a spinner
  while working, or a ringed dot when a background run is ready to review. Ready
  and question rows also show a Review/Answer action, but completed work still
  sits below the session being viewed. **Projects** is the folder tree: each
  project expands to its sessions, a row menu manages the project in Settings or
  deletes its record, and the header creates a new project and searches project
  names or session titles. Selecting a session in either view switches the chat
  column, and the Projects view keeps its tree open. **New session** asks for the
  workspace agent and the OpenCode agent together. **Activity** is the tool
  timeline. **Agents** turns the main column into the agent manager: the sidebar
  lists app agents for creation and selection, and the main column edits the
  selected agent's profile and avatar. OpenCode agents appear read-only with an
  `OC` badge. Chat-level agent switching and multi-agent group chat stay in
  Sessions. Closing the panel slides it away; the nav stays.
- Center: chat thread in a `MessageScroller`, composer pinned at the bottom. The
  header shows **Project / Session** for project sessions and the session title
  alone otherwise. Assistant messages carry the speaking agent's avatar and name
  once per consecutive group, with a group-level timestamp; replies from one
  speaker share a single lightly tinted bubble, and user messages keep theirs. A
  polite live region announces pending approvals. When **Agents** is selected,
  the agent manager replaces the chat and tool panel.
- Settings: the cog replaces the main column (chat and tool panel) with a
  full-width Settings pane and collapses the view sidebar, restoring it when
  Settings closes. The rail lists **General**, **Agents**, and **Modules**;
  **Agents** expands in place to **Roles** and **Avatars**.
  **Modules** manages bundled features; **General** shows app/OpenCode
  connection details and toggles OpenCode-agent visibility. **Roles** seeds the
  role library as a card grid with a search field and an All/Built-in/Custom
  filter: a **New role** card opens a naming dialog, and selecting a role swaps
  the panel to its editor with a back control. The editor sets each role's name,
  icon, instructions, and default tool permissions; roles are defaults, not
  caps, so an agent can combine roles and add tools. Unsaved edits and deletes
  use in-panel confirmations. The grid, detail header, and confirm dialog are
  reusable settings primitives so Skills and Connections can follow the same
  list → detail flow. **Avatars** enables or disables icon styles and picks the
  default style and background. The default background is transparent, and
  agents that do not set their own background follow the setting; individual
  agents can override it in the avatar picker. Per-agent settings live in the
  Agents manager. Skills, connections, and access methods come next. The
  sidebar stays visible.
- Right: resizable tool panel — **Explorer**, **Terminal**, **Preview** (selected
  file), and **Browser**. Explorer follows the active session (a plain session
  browses the agent workspace; a chat browses its own workspace, including
  `AGENTS.md` and the generated `.opencode/agents/*.md` files) and stays visible
  beside the chat; selecting a file switches the panel to Preview. Terminal and
  browser are placeholders until their providers land.
- Column edges: both side columns use one shared `ColumnHandle` primitive — the
  resize line and coral grip plus a filing tab with a small shadow. The tab hides
  or restores its column and stays available while collapsed; the tool tab sits
  below the tool header so it does not read as a tool tab. Drag, double-click
  reset, arrow/Home/End resize, and keyboard focus work on both. Width and open
  state persist for both. Collapsing eases over the same 200ms linear curve on
  both columns, and each tab rides its column's edge the whole way; drags
  suppress that easing so the edge tracks the pointer.
- Top bar: Project / Session (or session alone), model and agent selectors,
  connection, interrupt.

### Component inventory

Base (shadcn): `sidebar`, `resizable`, `scroll-area`, `command`, `dialog`,
`dropdown-menu`, `tooltip`, `badge`, `button`, `textarea`, `input`, `tabs`,
`sheet`, `empty`, `skeleton`, `separator`, `avatar`, `collapsible`, `item`,
`spinner`, `kbd`, `sonner`.

AI Elements (shadcn): `chat`, `message` (+ `bubble`), `prompt-input`,
`reasoning`, `trace` (+ `tool`, `terminal`, `code-block`), `confirmation`,
`model-selector`, `file-tree`, `suggestion`. `subagent`, `context`, and `plan`
land when their features land.

Markdown: **Streamdown**, with fenced code routed to `CodeBlock`, as the shadcn
Message docs recommend.

### Theme

Grok-like: near-black background, one accent, generous vertical rhythm, minimal
chrome, no card-on-card. Define OKLCH tokens in `index.css`; keep `.dark` as the
default and only v1 theme. Avoid `next-themes`; a plain class toggle is enough.

### State

- One store slice per feature: `chat`, `sessions`, `activity`, `shell`.
- No god store.
- No TanStack Query in v1. The SSE stream is the source of truth; REST calls only
  hydrate. Two caches would drift.
- Coalesce text deltas in an animation-frame buffer; do not re-render per token.

## 9. Build order

Every phase ships something usable. Seams are added when a second implementation
is scheduled, not speculatively.

### Phase 0 — spikes (half a day) — DONE

Results (2026-11-25):

- `Service.discover()` found the running service and `Service.headers()` supplied
  basic auth. No manual token handling needed.
- `@opencode/client@2.4.1` worked against the running `2.3.0` server for models,
  sessions, prompts, messages, events, and delete. The CLI version (`2.0.32`) is
  not the server version; pin the client to `2.4.x` and re-verify on upgrades.
- Event order for a simple prompt:
  `session.created` → `session.inbox.enqueued` → `session.execution.started` →
  `session.step.started` → `session.step.first-token` → `session.text.started` →
  `session.text.delta` → `session.text.ended` → `session.step.ended` →
  `session.usage.updated` → `session.execution.succeeded`.
- **`session.idle` did not fire.** Treat `session.execution.succeeded`,
  `session.execution.failed`, and `session.execution.interrupted` as the
  completion signals. Keep `session.idle` as a fallback only.
- `message.list` returns newest-first by default. Hydrate with `order: "asc"` or
  reverse explicitly.
- Session creation triggers MCP status/resource events for configured servers,
  so the event stream is noisy at startup. Filter by `sessionID` early.

Exit: server URL/auth flow verified, one event sample captured for text, one for
execution completion, and the message ordering confirmed.

### Phase 1 — shell (1–2 days) — DONE

1. Scaffold `electron-vite` React TS in a temp dir, then merge into this repo
   (the anti-slop kit already occupies the root).
2. Tailwind v4 + `@tailwindcss/vite`; `shadcn init`; add the base components.
3. Add AI Elements and Streamdown; build the three-pane shell with mock data.
4. Finish anti-slop manual steps: `AGENTS.md` snippet, package scripts, ESLint
   `react-hooks`, generate the component index + digest.
5. Set `imports.deny` rules for main/preload/renderer/shared and feature
   boundaries.

Exit: app launches, shell is navigable, mock thread streams, lint/typecheck/gates
pass.

### Phase 2 — sessions (1–2 days) — DONE

1. `composition.ts`, `OpenCodePort`, adapter, supervisor, health status.
2. IPC contracts, preload surface, zod validation.
3. Bot registry + workspace scaffold.
4. Session list/create/rename/delete against a real server.

Exit: create a bot, create a session, see it after restart.

### Phase 3 — streaming chat (2–3 days) — DONE

1. SSE reader + normalizer + IPC fan-out.
2. Hydrate/subscribe race handling.
3. Text and reasoning parts; Streamdown rendering; stop button.
4. Model and agent pickers bound to the session.

Exit: a real prompt streams markdown and reasoning, interrupt works, renderer
reload preserves the turn.

### Phase 4 — activity and approvals (2 days) — DONE

1. Tool parts as Trace lines with collapsible output.
2. Approval modal + inline Item; `once` / `always` / `reject`.
3. Pending approvals recover after a reload; interrupting a run rejects them.
4. Activity view mirrors the timeline.

Exit: an agent shell/edit action pauses for approval, resolves, and never hangs.

### Verification (2026-11-25)

- `pnpm dev` launches the window and reports `connected`.
- A CDP-driven prompt returned `pong` with streaming text and no console errors.
- A shell tool raised `permission.asked`; the approval card appeared, Allow
  resolved it, and the persisted output `output-check` rendered in the tool
  trace and the Activity pane.
- The composer stays inside the viewport after the flex-chain fix.
- After a renderer reload, selecting the session restored the pending approval
  card from `GET /api/permission/request`.
- Rename and delete worked from the session menu; agent switching persisted.
- Stop rejected the pending approval, cleared the card, and stopped the run.
- The packaged Windows app launches, reports `connected`, and loads the bot
  workspace. `dist/bot-factory-0.1.0-setup.exe` builds; signing is skipped.
- The view nav, panel views, explorer navigation, and tool panel were exercised
  over CDP: a file click switched the tool panel to Preview, Agents listed the
  roster and opened the create dialog, and closing the panel slid it away while
  the nav stayed clickable.
- `pnpm test` passes 22 tests (including the IPC wiring gate). `typecheck`, `lint`,
  docs, modularity, imports, duplicates, and encoding gates are green.

### Known gaps in v1

- The Windows installer is unsigned; code signing is a follow-up.
- macOS/Linux packaging is untested.
- Server crash recovery is implemented with backoff but was not exercised by a
  destructive test in this session.
- Hypagon Gateway adapter and browser capability (post-v1).

### Phase 5 — packaging — DONE

`electron-builder` produced `dist/bot-factory-0.1.0-setup.exe` with NSIS, and
`dist/win-unpacked/bot-factory.exe` launches, connects to OpenCode, and loads
the bot workspace. Signing is skipped because no certificate is configured.
macOS/Linux packaging is untested.

### Later (post-v1)

In rough order, each behind an existing seam:

1. Hypagon Gateway adapter + browser capability.
2. Multiple bots and a bot switcher.
3. Routines/automations (`/api/experimental/automation`).
4. Skills browser and bot presets.
5. Subagent sessions; session-to-session handoff already ships in the composer.
6. Chrome attach provider (CDP to the user's own browser).
7. Artifacts/diff pane.
8. Sandbox/container provider.
9. Runner server / job sidecar for team and enterprise execution.
10. Memory and retrieval (vector index) beyond session history, including
    semantic session search.
11. Multi-agent groups, shared sessions, and agents that create agents
    (participants, per-turn agent, routing).
12. Server-managed deployment policy (per-org/OU module state and labels).

## 10. Risks and open questions

| Risk                                                | Mitigation                                                                      |
| --------------------------------------------------- | ------------------------------------------------------------------------------- |
| `@opencode/client` peer deps / ESM in Electron main | Spike; fall back to a small typed HTTP+SSE client generated from `openapi.json` |
| Server auth unknown for a self-spawned instance     | Spike; prefer `Service.ensure()` and its headers                                |
| SSE hydrate race                                    | Buffer-then-snapshot protocol, tested with a fake server                        |
| CLI/client version drift                            | Pin both at 2.0.32 for v1; upgrade together                                     |
| Approval prompt hangs                               | Persist pending approvals; auto-reject on interrupt/quit                        |
| shadcn base vs radix variant                        | Pick the `base` variant and stay consistent with AI Elements docs               |
| Vite scaffold over an occupied root                 | Scaffold in temp, merge files, never overwrite kit files                        |
| Windows skills symlinks                             | Install with `--copy` (already done)                                            |
| Scope creep into gateway/browser work               | v1 ships `WorkspaceProvider` only; gateway is a separate phase                  |
| Gateway version skew (post-v1)                      | Health check + restart action; never assume tool schemas                        |

Open:

- App name and bundle id.
- Windows-only first, or cross-platform from day one.

## 11. Anti-slop adaptation

Installed at the root (opencode-anti-slop 0.4.5):

- 8 skills in `.opencode/skills/`, four commands (`/audit-ui`, `/deslop`,
  `/review`, `/review-deslop`), and the optional `code-reviewer` subagent.
- `scripts/anti-slop/` gates: duplicates, class literals, modularity, imports,
  docs, encoding, docs links, plus `review-scope` advice.
- CI workflow, `anti-slop.config.json`, `opencode.json`.
- Git hooks `pre-commit` (staged modularity + docs) and `pre-push` (full gates
  plus project typecheck/lint/test).
- The shadcn skill in `.agents/skills/shadcn/`.

Local tuning lives in `anti-slop.config.json`. Vendored shadcn UI, the shadcn
skill under `.agents/`, and the generated highlighter/hook files are
whitelisted. The import gate blocks renderer→main, main→renderer,
preload→renderer, and shared→electron; the rest of the budgets apply to our
code.

The kit's extension surface is the preset mechanism: a
`presets/<name>/manifest.json` is pure data that selects skills, sets scan
extensions, and merges starter config. We do **not** fork the kit. If the local
tuning proves reusable, we upstream an `electron-shadcn` preset (experimental
until it survives this repo, per the kit's own promotion rule).

### Project-specific checks

The generic gates cannot see this app's own invariants, so `scripts/checks/`
holds narrow gates that live outside `scripts/anti-slop/` and therefore survive
a kit upgrade (`--force` rewrites the kit directory).

- `check-ipc.mjs` (`pnpm check:ipc`) enforces the acceptance criteria the type
  checker cannot: every channel preload invokes has an `ipcMain.handle`, every
  handler is reachable, preload listeners have a main sender, `send` matches
  `ipcMain.on`, no channel is registered twice, and any handler that reads its
  input calls a zod `.parse()`. It prints file and line for each issue and
  reports dynamic channel names as unchecked instead of passing silently.
- `pnpm test` runs the gate before Vitest, so the pre-push hook and CI check it
  without editing kit-owned hook files.

Add a check here only for a rule this repo owns and a general tool cannot
express; anything reusable belongs in `anti-slop.config.json` or upstream.

## 12. v1 acceptance criteria

- App launches on Windows and reports OpenCode connection state.
- A bot workspace is created and its config is discoverable by the server.
- Prompt → streaming markdown + reasoning, with a working stop button.
- Tool calls render as trace lines with status and collapsible output.
- An approval blocks the run, resolves from the UI, and never hangs.
- Renderer reload and app restart preserve turns (re-hydration, not replay).
- Killing the server recovers without losing the session list.
- Renderer has no Node access; every IPC payload is validated.
- `ComputerProvider` has exactly one implementation and no unused gateway code.
- `lint`, `typecheck`, tests, duplicate/import/docs gates are green.

## 13. Post-v1 idea — runner server (sidecar)

The desktop app stays local-first; the runner server is optional. It turns the
same agent runtime into a job server for teams and enterprise deployments.

```text
Desktop ── RunnerPort ──> LocalRunner (v1)
                    └───> RemoteRunner ──HTTP/SSE──> Runner server
                                                     ├─ /v1/jobs
                                                     ├─ JobStore (SQLite → Postgres)
                                                     ├─ lease queue + workers
                                                     ├─ OpenCode worker pool
                                                     └─ ExecutionProvider (host → container)
```

Design constraints:

- **One event contract.** The server emits the same `AppEvent` envelope, so the
  renderer reducer and UI work unchanged.
- **Ports, not branches.** `RunnerPort` has `LocalRunner` and `RemoteRunner`;
  `ExecutionProvider` has `host` and `container`; `JobStore` has SQLite and
  Postgres adapters. The desktop does not import server code.
- **Workspace split** when this starts: `apps/desktop`, `apps/server`,
  `packages/contracts`, `packages/runner-core`. The current
  `src/main/opencode/*` moves into `runner-core`.
- **No unrestricted host shell for remote jobs.** Container execution is the
  enterprise default; host execution is for a trusted localhost sidecar.
- **Approvals cannot block headless runs.** Per-job or per-tenant policy:
  auto-deny, allow read-only tools, or route to a human/webhook.
- **Tenant isolation** covers workspace, credentials, and provider config.
  OpenCode auth is global by default, so this needs one service per tenant or
  per-job credential injection.
- **Audit** records submitter, workspace, tools, cost/tokens, and outcome.
  Secrets are referenced by name, never placed in job payloads.

Job API v1:

- `POST /v1/jobs` `{ workspace, prompt, agent?, model?, labels?, idempotencyKey? }`
- `GET /v1/jobs`, `GET /v1/jobs/{id}`
- `POST /v1/jobs/{id}/cancel`
- `GET /v1/jobs/{id}/events` (SSE)
- Bearer token first; OIDC later.

Execution semantics: lease → run → persist; idempotency keys, retries with
backoff, max attempts, timeout, per-worker and per-tenant concurrency, cancel.
Lifecycle: `queued → running → succeeded | failed | cancelled`.

Phases:

1. Contracts, SQLite store, one worker, token auth, SSE; localhost sidecar.
2. `RemoteRunner` in the desktop app, runner selector, job list and live events.
3. Leases/multi-worker, retries, audit, usage/cost.
4. Postgres, OIDC, container execution, metrics.

Open decisions: localhost-only first vs remote from day one; host vs container
execution; headless approval policy; single-tenant first vs tenant isolation
designed now.

## 14. Post-v1 idea - memory and retrieval

There is no first-class memory or vector store in v1. What exists today:

- OpenCode session history (the transcript and compaction).
- `AGENTS.md` and workspace files as durable, human-editable instructions.
- The Hypagon Gateway's own Cortex/LanceDB memory, which is external and not
  wired into this app.

A future memory layer should be a `MemoryProvider` port, not ad-hoc calls:

- `WorkspaceMemory` - local SQLite FTS plus an embedding index, per-bot scope.
- `GatewayMemory` - the gateway's Cortex, when its components are importable.
- Retrieval is a tool (or a pre-prompt step) that returns cited snippets; the
  agent decides when to recall, and the UI shows what was retrieved.
- Enterprise: per-tenant namespaces, retention policy, access control, and an
  audit trail for writes.

### Local-first storage, optional remote backup

The memory store follows the same rule as the app: the local store is canonical
and the only thing on the hot path. A remote store is an optional durability or
sharing target, never a dependency.

- **Local (canonical):** SQLite (FTS5 plus a vector index such as `sqlite-vec`)
  or LanceDB, under the app's `userData`. Per-bot and per-tenant namespaces.
- **Remote (optional):** S3-compatible object storage for encrypted snapshots,
  or Postgres plus `pgvector` for shared team memory. The adapter is a port:
  `MemoryStore` with `LocalMemoryStore` and `RemoteMemoryStore`.
- **Write path:** commit locally and append a monotonic outbox row in the same
  transaction. A background sync worker batches the outbox to the remote; local
  reads and writes never wait on the network.
- **Sync semantics:** append-only records with stable IDs and tombstones, so a
  restore or a second device can merge by ID. Local unsynced writes win; the
  remote never overwrites them. Batched, idempotent, resumable.
- **Backup vs sync:** backup is one-way snapshots plus outbox replay for
  disaster recovery; sync is bidirectional for multi-device or team memory.
  Both are optional and configured per bot or per tenant.
- **Security:** encrypt at rest and in transit; namespace isolation; retention
  policy; remote credentials in the OS keychain or a secret manager, never in
  memory records.

For the gateway's Cortex, the same rule applies, but the gateway owns its
storage. Our adapter reads through the gateway API and exposes its backup
configuration rather than writing to its database directly.

Deferred until the chat loop and approvals are stable; adding vectors earlier
would give the model a second, unaudited source of truth.

## 15. Foundations - labels, modules, and configuration

Status: slice A implemented (2026-11-26). Agent presets are slice B.

Decisions made before implementation:

- **Bundled only.** No runtime plugin loading; plugins are trusted code compiled
  into the app. This is a security boundary, not a limitation to work around
  later.
- **The current app surface is required.** Sessions, Projects, Activity, and
  Agents views, plus the Explorer tool panel, stay on. Optional modules are other
  tool panels and future integrations (for example yt-dlp).
- **One labels file**, `app.config.json` at the repo root.

Goals:

1. A derivative app (org or use case) rebrands and trims features by editing
   config, not source.
2. A third party adds a view, tool panel, or agent preset without touching the
   shell.
3. Users, and later an org policy, turn features on and off through one model.

### 15.1 Vocabulary

- **Plugin** - a bundled code unit that registers modules and their
  contributions. Trusted code compiled into the app.
- **Module** - the user-facing feature: a row in Settings > Modules, a nav entry,
  a tool-panel tab, or all three. A module may contribute nothing visible yet
  (for example a CLI integration).
- **Contribution** - a typed extension point a module fills: `view`,
  `toolPanel`, `agentPreset`.

The UI and the code both say "module"; "plugin" is only the packaging unit.

### 15.2 Trust and loading

Plugins are **bundled at build time** through `src/renderer/src/plugins/index.ts`.
No `eval`, no remote JavaScript, no runtime import of user files.

The renderer holds `window.api` (sessions, files, permissions), so untrusted JS
there is a full app compromise; Electron's sandbox does not help once code runs
inside the preload-exposed page. A runtime host was considered and rejected for
this product stage: it needs an out-of-process host, capability manifests,
signing, and sandboxed UI, and none of that is worth building before the module
surface is stable. The registry is versioned (`apiVersion: 1`) so the same
definitions could move behind an RPC later without changing consumers.

To add a plugin, create a `PluginDefinition` and register it in
`plugins/index.ts`. A duplicate module id across plugins is a startup error;
re-registering the same plugin id replaces its modules so hot reload stays
clean.

### 15.3 Interfaces (sketch)

```ts
interface PluginDefinition {
  id: string // 'core' | 'vendor.name'
  apiVersion: 1
  modules: ModuleDefinition[]
}

interface ModuleDefinition {
  id: string // 'sessions' | 'browser' | 'vendor.ytdlp'
  version: string
  icon: LucideIcon
  nameKey: LabelKey
  summaryKey: LabelKey
  detailKey?: LabelKey
  required?: boolean // core; cannot be disabled
  defaultEnabled: boolean
  contributes?: {
    views?: ViewContribution[] // nav entry + panel body
    toolPanels?: ToolPanelContribution[]
    agentPresets?: AgentPreset[]
  }
}

interface ViewContribution {
  id: string
  order: number
  component: ComponentType
}

interface ToolPanelContribution {
  id: string
  order: number
  component: ComponentType
}

interface AgentPreset {
  id: string
  nameKey: LabelKey
  summaryKey: LabelKey
  instructions: string
}
```

Views and panels are self-contained components that read the store; plugins do
not receive host-specific props. New contribution kinds are additive.

### 15.4 Enablement and fallback

- Order: registry default, then build config, then user settings, then org
  policy (later).
- `required` modules ignore user settings and policy and show a Core badge. The
  required set is the current app surface: the Sessions, Projects, Activity, and
  Agents views plus the Explorer tool panel.
- If the active view or tool panel is disabled, the app falls back to the first
  enabled contribution by order. No blank panel and no invalid state.
- Toggles apply immediately; a disable never needs a restart.

### 15.5 Labels

`app.config.json` at the repo root is the single source of user-facing strings:

```json
{
  "labels": {
    "app.name": "Bot Factory",
    "module.sessions.name": "Sessions"
  },
  "modules": {}
}
```

- `LabelKey = keyof typeof config.labels`: a typo is a compile error, and a fork
  that drops a key breaks the build instead of shipping a placeholder.
- `label(key, vars?)` supports `{name}` interpolation from day one; plurals wait
  until a language needs them.
- Forking is editing one JSON file: no code changes and no duplicate defaults.
- Migration is incremental: shell, nav, modules, agents, sessions, and tool
  panel first; remaining prose after. New UI must use labels.

### 15.6 Persistence and policy

- **Build defaults** live in `app.config.json` (checked in).
- **User settings** live in `userData/settings.json` through `JsonStore`:
  `{ "version": 1, "modules": { "browser": false } }`.
- **Org policy** (later) is a signed document served by the runner server:
  `{ tenantId, version, modules: { id: { enabled, locked } }, allowedPlugins }`.
  It is cached for offline use; the last known policy wins when the server is
  absent, so local-first still holds.
- Precedence: policy, then user, then build, then registry default. A policy can
  force a state and lock the toggle; the UI explains why.
- Settings carry a schema version and a migration step; every read is validated
  with zod at the IPC boundary.

### 15.7 Settings > Modules

The cog at the bottom of the view nav opens a full-width **Settings** pane in the
main column (it replaces chat and the tool panel, and keeps the sidebar):

- Two vertical tabs: **General** (default) and **Modules**, in a fixed left rail
  inside the settings pane. Only the content column scrolls.
- One row per module: icon, name, summary, toggle, Core badge.
- Clicking the row text opens a dialog with the longer description, version, and
  toggle.
- Disabled modules stay listed so they can be restored.
- Disabling a view removes its nav entry; disabling a tool panel removes its
  tab; the active selection falls back as in 15.4.
- General shows app version and the OpenCode connection details.
- Nothing installs at runtime in v1; the list is what the build ships.

### 15.8 Agent presets

Implemented in slice B. The create-agent dialog lists presets contributed by
enabled modules plus **Blank**. Picking one selects standing instructions; the
renderer sends them with the create request (`createBotSchema` caps them at 8000
characters) and main writes them into the new workspace's `AGENTS.md` above the
standard working rules. Presets are text, not code, so they cross the IPC seam
safely.

Built-in presets ship on the Agents module: Planner, Code reviewer, and Writer.
A preset contributes `{ id, nameKey, summaryKey, instructions }`; a derivative
app or plugin adds more through `contributes.agentPresets`.

### 15.9 Rollout

1. **A - foundations (done):** labels, settings persistence, registry, Modules
   view; nav and tool panel are registry-driven. No feature was added or removed.
2. **B - presets (done):** agent presets contribute through the module API and
   seed the create-agent dialog and the workspace's `AGENTS.md`.
3. **C - policy:** server-issued module policy with the runner server (post-v1).
4. **D - groups:** multi-agent sessions (post-v1).

### 15.10 Decided

- **Plugin loading:** bundled only. A runtime host is out of scope and would
  require an out-of-process capability model.
- **Required modules:** the current app surface (Sessions, Projects, Activity,
  Agents, and the Explorer tool panel) is locked. Other tool panels and future
  integrations toggle.
- **Labels file:** JSON at the repo root, imported and typed at build time.
- **Persistence:** `userData/settings.json`, versioned and zod-validated.
- **Agent presets:** contribute `{ nameKey, summaryKey, instructions }`; the
  dialog sends instructions as text, never code.

## 16. Post-v1 idea - more than one agent runtime (A2A) and media generation

Today the app speaks exactly one agent runtime: the OpenCode server behind
`main/opencode/*`. The idea here is to run **Codex CLI** and possibly
**Antigravity CLI** alongside it, so a chat can bring in the agent that suits
the job. Near-term motivations:

- Use Codex where it is stronger (for example image generation, which OpenCode
  does not do natively) without leaving the app.
- Keep a long refactor on one agent while another agent in the same
  conversation handles a media or research request.
- Avoid being stranded if one runtime changes its CLI or stops being viable.

### Candidate: A2A (Agent2Agent) and `a2a-js`

`https://github.com/a2aproject/a2a-js` implements the A2A protocol: an agent
publishes an **agent card**, tasks move through a lifecycle, results stream as
events, and deliverables come back as **artifacts**. That shape matches our
`AppEvent` stream and file-based workspaces far better than screen-scraping a
CLI.

Questions to answer before adopting it:

- Does `a2a-js` give us a hostable server in the main process (or a sidecar)
  that wraps `codex exec` as a task, plus a client we call from our own code?
  If yes, the seam is `AgentRuntimePort` with an `A2A` implementation next to
  the current OpenCode one.
- How do A2A task states map to our `RunState`
  (`queued/running/succeeded/failed/cancelled` -> `running/succeeded/failed/
interrupted`)?
- A2A supports **cancel** but not granular tool approvals. Codex's sandbox and
  approval model is coarser than OpenCode's per-tool permissions. Decide
  whether a Codex-backed agent runs under "auto" (workspace-write, no prompts)
  or must ask the human before risky commands.
- Workspace semantics: Codex runs with an explicit working directory; keep the
  one-runtime-per-workspace rule so two CLIs never write the same agent
  workspace at once.
- Identity: sessions currently come from OpenCode. A runtime-aware id
  (`codex:<id>`) keeps transcripts, interrupts, and reloads unambiguous.

If agents are invited into a conversation rather than dispatched as jobs, the
runtime belongs on the **agent profile** (which chat agent is backed by which
runtime) rather than on the work item. That is the simpler seam to aim for.

### Cheaper alternative worth a spike first

A direct adapter (`codex exec --json`, JSONL events -> `AppEvent`) needs no
protocol, no server, and no agent card. If the only goal is "one more runtime,
mostly for media", a `CodexCliPort` may be a day of work; A2A starts to pay off
when third-party agents (other people's servers) join a conversation, or when
we want the same abstraction for Antigravity CLI.

### Media generation

Three routes, not mutually exclusive:

1. **Codex image tool** - an agent turn that asks for an image, with the file
   landing in that agent's workspace and linked back into the chat.
2. **FAL MCP server** - register FAL's MCP server with OpenCode, so any agent
   can call image/video generation as a tool. Lowest effort, works with the
   runtime we already have, and keeps the provider key in one place.
3. **Our own image tool** - a thin FAL (or other) REST call behind a port,
   exposed as a chat action or a structured tool.

Whatever a runtime produces should arrive as a **file plus a short written
summary**, so the chat can show it and the workspace can keep it. That artifact
contract should stay runtime-neutral: an OpenCode turn, a Codex turn, and a
FAL-MCP tool call should all report the same way, and the UI should not care
which one produced the work.

### Codex account surfaces: usage and images

We already reach into a signed-in Codex account from the outside, and the pattern
is worth repeating inside the app:

- **Rate limits.** `codex app-server` speaks JSON-RPC over stdio:
  `initialize` (with a `clientInfo`) then `account/rateLimits/read`. The reply
  carries the plan type, a 5-hour window and a weekly window
  (`usedPercent`, `resetsAt`, `windowDurationMins`), a credits balance, and the
  reset-credit count. A Plus account has no monthly window, so the UI should say
  so rather than invent one. Credentials come from `~/.codex/auth.json`; the
  app never has to hold a key. `scripts/codex-usage.mjs` is the working
  reference (`pnpm codex:usage`, `--json`).
- **Images.** The `codex-imagegen` MCP (`npx -y codex-imagegen-mcp`) borrows the
  same sign-in, so image generation costs the Codex plan rather than a separate
  FAL key. It exposes `generate_image`, `edit_image`, `remove_background` and
  `auth_status`.

What that could become in Agent_:

- A **usage meter** in the status bar or settings that reads the two windows
  through main (a `CodexAccountPort` with a spawn-based adapter), refreshed on
  demand rather than polled.
- **Codex as a participant** that contributes images while an OpenCode agent
  does the code, which is the A2A idea above with a concrete first use case.
- **Image generation as a tool** any participant can call, with the file landing
  in the workspace and the chat showing a thumbnail plus the path — the same
  artifact contract as the media section.

Keep the seam in `main`, behind a port, and treat the wire format as
experimental: the app-server and its methods are marked `[experimental]`, so the
adapter should degrade to "usage unavailable" rather than break a session.

Open questions: runtime per agent profile, per conversation, or per invited
participant? Does A2A earn its keep before we have a second real use case? Do
we ship FAL MCP first because it is the smallest path to generated media?

## 17. Chats and agent definitions

A chat is the primary surface. You start one, choose participants (your agents
and OpenCode agents), and mention one by name to hand them work. There are no
missions, boards, or dispatches: the conversation is the product.

### What a chat is

- There is one entry point: **New session**, with one roster. Choosing a single
  agent gives a session with one participant; choosing more adds participants to
  the same conversation. Two dialogs for one job is the failure the surface gate
  exists to catch.
- A one-agent session can gain participants later from session settings: the
  runner creates a workspace for the roster, moves the live OpenCode session
  there and attaches the chat record, so the conversation carries over and the
  model is the same from then on. Files the agent made in its own workspace stay
  behind; its cwd is the new session workspace.
- One selected app agent hosts the session (marked **Host**), owning the
  workspace and starting it. At least one app agent is required; an OpenCode-only
  roster has no workspace owner.
- `Chat` records name, workspace, session, owning `botID`, brief, and participants.
- Participants are `kind: 'agent'` (an app agent) or `kind: 'opencode'` (an
  OpenCode agent). Each gets a handle (`@ada-lovelace`) used for delegation.
- Opening a chat materialises `userData/chats/<id>/workspace` with an
  `AGENTS.md` roster and one `.opencode/agents/<handle>.md` per app agent, using
  `mode: subagent` plus that agent's resolved role/skill instructions and model.
  OpenCode agents are referenced, not copied, so they must be defined in the
  workspace's config or globally.
- The chat session starts in that workspace with the first app agent as its
  owner, using that participant's resolved model.
- A chat can be seeded from one or more teams. Their rosters merge (a member in
  two teams is added once) and each non-empty brief becomes a `### <team name>`
  section under `## Brief` in `AGENTS.md`, in the order the teams were applied.
  Removing a team recomputes the roster from the teams that remain; clearing
  them returns the roster to the default host. A team always opens a chat, even
  with one member, so the brief has somewhere to live.
- A running chat's roster is editable from its session settings panel: one row
  per participant under a fixed Participant / Model / Reasoning / Status column
  bar, with its model and reasoning controls, handle, model slot and remove
  button, plus Add participant and Save as team. The panel grows out of the top
  bar (its cog carries a label tooltip), pushes the chat down, and blurs the
  transcript by two pixels in the same 200ms ease; the composer stays crisp
  because it sits outside the panel's sibling column. Escape closes the panel, and
  so does leaving or deleting the session it was opened for. The card for the host
  edits the session's model and its reasoning variant; every other app agent's row
  stores a model override for this session, and its reasoning variant is written
  into the participant's subagent file as the `providerID`/`model`/`variant`
  object. Add any candidate, remove anyone except the host, who owns the session.
  An edit rewrites `AGENTS.md`, writes or deletes the affected
  `.opencode/agents/*.md` file, and keeps every unchanged participant's handle,
  so mentions already in the thread still resolve. The stored `Chat` and the
  OpenCode agent list both update without restarting the session: OpenCode
  hot-reloads the workspace's agent files, and delivers ambient `AGENTS.md`
  changes before the next prompt.
- A project session edits its own roster the same way: it writes the project's
  managed agent file for anyone new and leaves the pool's files alone on removal,
  and it rewrites its session instruction so the coordinator delegates only to
  the rows on screen. Editing marks the session as customised, so a later project
  change no longer overwrites it.
- A chat snapshots the teams that seeded it, so the header keeps showing
  provenance even after a team is renamed or deleted. Renaming the session also
  renames the chat record and writes the new `AGENTS.md` heading; deleting it
  removes the session, the chat record, and the chat's workspace together.
- The composer completes participants: typing `@` lists the chat's roster and
  filters by handle or name; arrows move, Enter or Tab insert `@handle `, and
  Escape dismisses. The menu only opens when `@` starts a word, so an email
  address in a prompt does not trigger it.
- The same composer completes sessions with `#`: the list opens immediately on
  `#`, current project first and then by recency, and the row shows the project.
  A message that starts with `#handle` is sent to that session with `queue`
  delivery, so a working session accepts it and runs it after the current turn.
  Typing `/` lists commands in the same menu: `/tell <session> <message>` is the
  command form of the same routing, `/link <session>` links a session to the
  chat and shows a bar with Open, Unlink and a queue/steer delivery toggle,
  `/fork` copies the linked session's history into a child and links that,
  `/handoff <project> <goal>` starts a session inside that project's folder with
  its roster, writes `HANDOFF.md` (goal, origin id, what done means), sends the
  goal and links the new session; a project with teams takes the team name after
  the project (`/handoff Site Launch ship it`), and a project already held by
  another live link refuses a second handoff and names the owner. `/stop`, `/new`,
  `/rename <title>` and `/review` act on the active session without a model turn.
  Relayed messages carry a `from` header with the origin session id, so the other
  agent can reply with `tell_session` or `/tell <id>`.
  A `#` that filters to nothing (an issue number, a markdown heading) closes the
  list and stays literal text.

### What an agent is

Identity, a base role, two model slots, extra skills, and a definition.

- **Role** supplies standing instructions and default tool access; the Roles
  library already exists and agents point at it with `profile.roleID`.
- **Definition** adds what the role cannot know: a routing line
  (`description`, shown to the coordinating model), persona, method, output
  contract, and an optional `steps` cap. `resolveInstructions` appends persona,
  method, and output as `## Persona` / `## How you work` / `## Output` sections
  between the role and the skills.
- **Free model / paid model**: each agent names one of each. Global defaults live
  in settings. Resolution is `agent slot -> global default -> OpenCode default`,
  so declaring which model counts as free is a user choice, not a pricing guess.
- **Skills** are additive packs (`shared/skills.ts`): instructions appended to
  the role, plus any tool grants they need. Roles keep a `skillIDs` field for
  their own defaults.
- **Permissions**: `resolvePermissions` turns the resolved role + skill tool
  policy into OpenCode `permissions` rules, written into every chat subagent
  file. `allow` / `ask` / `deny` in the Roles UI is therefore enforced, while
  `glob`/`grep` stay allowed for discovery. Plain sessions still use the
  workspace scaffold's fixed permissions.
- **Spend mode** belongs to each participant (`free` by default), so a cheap
  model can do grunt work while the reviewer in the same conversation uses the
  paid slot. A chat-wide switch would throw that away.

### Surfaces

Dialogs, views, panes, and sheets are user-facing surfaces, and each declares
`@surface <capability> - <summary>` (or `@primitive <reason>`). The gate fails
when two surfaces claim one capability, so a second "start a conversation"
entry point cannot arrive quietly under a different filename. `pnpm reuse "<job>"`
ranks surfaces, documented exports and dependencies before anything new is
built; `--semantic` optionally asks the JEV decision model and falls back to the
lexical result. `docs/SURFACES.md` is generated, and the component-index digest
links to it.

The original JEV proposal is kept in
[docs/ideas/jev-surface-discovery.md](ideas/jev-surface-discovery.md) as the
reasoning trail; the kit now ships the deterministic registry behind it.

### Phases

| Phase | Slice                               | Status      | Acceptance                                                                                                                        |
| ----- | ----------------------------------- | ----------- | --------------------------------------------------------------------------------------------------------------------------------- |
| 1     | Save a chat as a team               | **Shipped** | The chat header opens a prefilled team (name, brief, current roster); saving adds a normal team                                   |
| 2     | Two teams in one chat               | **Shipped** | Applying a second team merges rosters; briefs keep their team headings; clearing resets                                           |
| 3     | Edit participants in a running chat | **Shipped** | Add/remove agents without losing the thread; workspace roster and subagent files update; document what a live session can pick up |
| 4     | @-mention autocomplete              | **Shipped** | Typing `@` lists current participants; selecting inserts the handle; keyboard-only usable                                         |
| 5     | Chat lifecycle + team provenance    | **Shipped** | Rename rewrites the chat and `AGENTS.md`; delete removes chat and workspace; the header names the teams that seeded it            |
| 6     | Per-chat workspace in Explorer      | **Shipped** | A chat session browses its chat workspace (`AGENTS.md`, generated subagents); a plain session still browses the agent workspace   |
| 7     | App-owned workspace locations       | **Shipped** | Default `Documents/<app name>`, Settings parent, per-chat parent, every workspace is a Git worktree for OpenCode undo             |

| 8 | Projects + multiple teams | **Shipped** | A project folder is the session cwd with one shared agent pool; each session is scoped to a team; sessions move with OpenCode `session.move`; deleting never removes the folder |

### Deliberately not built

Teams seed conversations and a chat can become a team. Not yet: team-level
coordination (a lead deciding who answers), changing a project folder, and
migrating existing workspaces into the new layout.
