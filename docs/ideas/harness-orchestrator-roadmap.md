# Agent_ Multi-Harness Orchestrator — Experimental Roadmap

Status: draft plan, 2026-12-25. Target branch: `experimental/harness-orchestrator`.
Scope: experimental branch first; production paths stay untouched until a slice proves itself.

## 1. Goal

Add a hand-rolled, minimal multi-harness layer to Agent_ so that:

- A chat can mix participants running on **different harnesses** (peer mode), while every
  existing OpenCode chat, session, roster, team, schedule and stored data keeps working
  through the current `OpenCodePort` path unchanged.
- Each harness uses its **native strengths** instead of a lowest-common-denominator wrapper:
  OpenCode native service, Codex `app-server`, ACP agents, and later Claude Code / Pi.
- **ACP** is the breadth adapter for ACP-compatible agents.
- **A2A v1.0** is the boundary for remote/opaque agents (e.g. eve.dev A2A channel,
  external A2A agents) and optionally for exposing Agent_ agents.
- Execution can be **local**, in **containers/VMs**, or **remote**; defaults stay open and
  free (local processes, Docker/Podman, stdio ACP), with managed sandboxes strictly optional.
- Codex is the first new harness; ACP gives wide compatibility; orchestration owns
  inter-agent messaging and delegation.

### Non-goals for v1 of the branch

- Replacing or migrating existing OpenCode-native chats.
- Forking or vendoring Alook's `@alook/agent-driver`.
- Depending on Vercel AI SDK `HarnessAgent` for core paths (revisit only as an optional
  sandboxed lane later).
- Workflow "durable World", cloud accounts/sync, mobile, marketplace, push notifications,
  gRPC / HTTP+JSON A2A bindings, extended Agent Card, A2A 0.3.
- Fork/compact/move parity for every new harness. Capability-gate: hide what a harness lacks.

## 2. Decisions already made

| Topic | Decision |
|---|---|
| Mixed chats | Yes, if possible — via peer mode; existing chats stay native mode |
| Existing OpenCode | Must keep working; legacy `OpenCodePort`, chats, rosters, teams, schedules untouched |
| Execution | Local + remote JS sandboxes + VMs/containers; open/free defaults |
| Next harness | Codex (installed locally) |
| Compatibility | Wide via ACP; A2A for remote agents (eve has an A2A v1.0 channel) |
| Interop | Minimal ACP + A2A; A2A data model internally, A2A wire only at boundary |
| Approach | Hand-rolled minimal core, not an Alook fork; reuse official SDKs |
| Persistence | Own event log + native session refs; no Workflow World |

## 3. Architecture

```
Renderer (chat, participants, harness badges, task cards, approvals)
    │ IPC / AppEvent (existing pattern)
Main
  └─ HarnessOrchestrator (rooms, participants, inboxes, tasks, delegation, budgets)
       ├─ Legacy native chats ── existing ChatRunner/OpenCodePort (unchanged)
       ├─ Peer chat runtime
       │    ├─ session store + event log (SQLite/JSON under userData)
       │    ├─ task/message/artifact model (A2A v1.0-shaped)
       │    └─ Host tool: delegate() → injected into every harness
       └─ Runtime adapters (one per harness)
            ├─ opencode-native   (wraps existing OpenCodePort; local or remote base URL)
            ├─ codex-native      (installed codex app-server; reuses Codex login)
            ├─ acp               (@agentclientprotocol/sdk client; queue busy input)
            ├─ a2a-client        (remote-a2a participant, @a2a-js/sdk; eve etc.)
            └─ fake              (tests/conformance)
       └─ Sandbox / workspace seam
            ├─ local workspace (default; existing Documents/Agent_ workspaces/worktrees)
            ├─ container (Docker/Podman; stdio ACP, workspace bind/copy) — later slice
            └─ remote/VM (later; optional AI SDK HarnessAgent lane for sandboxed runs)
Boundary:
  └─ A2A server (@a2a-js/sdk): expose Agent_ agent/team as v1.0 JSON-RPC server (later slice)
```

### Core contract (keep small)

- `RuntimeAdapter`: `id`, `probe()`, `capabilities()`, `openSession(request)`.
- `RuntimeSession`: `id`, `nativeRef?`, `send(input, mode: 'steer' | 'queue')`,
  `interrupt()/cancel()`, `respond(approval|question)`, `events(): AsyncIterable<RuntimeEvent>`,
  `close()`, optional `resume(ref)`.
- `RuntimeCapabilities` (JSON-serializable): `steer`, `queue`, `approvals`, `questions`,
  `resume`, `modelSelection`, `reasoningEffort`, `fastMode`, `modes`, `configOptions`,
  `compact`, `fork`, `fork/compact/diff` etc., plus `streaming: 'token' | 'coarse'` and
  `sandbox: 'host' | 'sandboxed'`.
- `RuntimeEvent` (normalized, optional native passthrough): turn started/ended(outcome),
  text.delta, reasoning.delta, tool.call/update/result, approval.requested/answered,
  question.requested/answered, plan.updated, usage, compaction, diagnostics, error.
- Receipt: `{ commandId, status: 'accepted' | 'queued' | 'rejected', mode, attemptId }`;
  queued is not delivered; cancel/idempotency tracked by orchestrator.
- A2A-shaped domain objects: `Message` (parts: text/file/data), `Task`
  (`id, contextId, parentTaskId, from, to, status, state, artifacts, history?`), `Artifact`.
  States: `submitted, working, input-required, auth-required, completed, failed, canceled, rejected`.

### Orchestrator behaviour

- **Entities**: Agent identity; Session (runtime binding + workspace + native ref);
  Room/Chat (transcript + participants + mode `native | peer`); Task (delegation);
  Message; Artifact; Approval.
- **Native mode**: exactly today's OpenCode chat (host harness hosts its own subagents).
- **Peer mode**: every participant is its own runtime session, on its own harness/model/workspace.
  A mixed chat is a peer room. Legacy chats are never converted.
- **Delegation / messaging**:
  - `delegate(to, instruction, inputs?, wait?, budget?)` exposed as a host tool in every
    harness via its native mechanism (OpenCode client MCP today; Codex host tools/MCP;
    ACP host tools via MCP; A2A maps to remote message).
  - Room messages / `@handle` mention routes a message to a participant's inbox.
  - Tasks are async by default: caller receives `{ taskId, status }`; completion is delivered
    as an inbox message/tool result. Optional `wait` for short tasks.
  - A delegated result is an artifact (summary text + optional file refs/patch), not implicit
    shared memory.
- **Scheduling/safety**: one active turn per participant + inbox; busy input steers only if
  capability says so, otherwise queues (UI truthful); parent cancel cascades to children;
  cycle detection; depth limit (default 3); per-task deadline/step budget optional; dedupe
  by command/task id; approvals routed with participant/task context.
- **Persistence**: session store (session ↔ chat, participant, harness, native ref, workspace,
  sandbox, state), event log/transcript, tasks, inbox, artifacts, remote endpoint config.
  Resume native sessions on reload where capability allows.
- **Workspaces/sandbox**: each session gets a `WorkspaceRef`; policy shared workspace vs
  per-participant worktree/clone (default TBD in Slice 1; recommendation: per-participant
  worktree for peer coding rooms, artifacts for handoff). Host tools and credentials stay
  host-side where possible; sandbox handles the filesystem/process surface.
- **Remote**:
  - Native remote OpenCode server: same adapter with a `baseUrl`/auth config (HTTP+SSE).
  - `remote-a2a`: card discovery at `/.well-known/agent-card.json`, JSON-RPC binding,
    `A2A-Version: 1.0`; methods `SendMessage`, `SendStreamingMessage`, `GetTask`, `ListTasks`,
    `CancelTask`, `SubscribeToTask`. Map A2A task/context to our Task; `input-required` →
    chat prompt; auth header from settings/credential store. Eve specifics: one task at a time
    per context, task = one turn, artifacts whole at completion, coarse status/tool updates,
    no push/extended card/gRPC.
  - eve.dev: primary test target through its A2A channel (`POST /eve/v1/a2a`). eve's native
    remote sessions (`/eve/v1/session`) are out of scope unless fine-grained streaming needed.
  - OpenCode has no native A2A (open feature request anomalyco/opencode#62903); optional
    A2A facade for external callers later, not needed internally.

## 4. Slices

Each slice is its own small change set on the experimental branch; run the anti-slop gates
before committing (`pnpm gates` / run-gates once per change set), add exports/docs as
required by the kit, and keep `OpenCodePort` behaviour stable.

### Slice 0 — Contract, store, fake adapter (foundation)

Deliverables:
- `src/shared/harness/` types (capabilities, events, receipts, Task/Message/Artifact) and
  `src/main/harness/` skeleton: registry, orchestrator types, session/event/task store
  (reuse existing SQLite/JSON patterns; new userData file, not existing chats DB).
- In-memory fake adapter implementing steer/queue/approval/resume and a scripted event stream.
- Delegation task-graph core: create child task, deliver result to parent inbox, cancel cascade,
  depth/cycle checks; unit tests (Vitest).
- No renderer changes, no existing files modified except composition wiring behind a flag.

Acceptance:
- Fake sessions run a turn, emit normalized events, approval round-trip, cancel cascade,
  resume restores a session; all unit tests green; `pnpm gates` green.
- Existing app unaffected when feature flag off.

### Slice 1 — Peer-room orchestrator + OpenCode as a peer + delegate tool

Deliverables:
- Room/participant/inbox model persisted; participant kinds include existing OpenCode agent
  adapter (wrap `OpenCodePort`; no changes to legacy chats).
- `delegate` host tool implemented over the existing client-MCP bridge for OpenCode
  participants (toolbox/schedule bridge patterns).
- Orchestrator: routing by handle, busy-input steer/queue per capability, task states,
  artifacts, transcript events; minimal IPC handlers + renderer room view behind flag
  (new chat creates a peer room; legacy chats remain native).
- `@surface`/UI contract as needed for a new view/panel; follow `docs/UI.md`.

Acceptance:
- Two fake harnesses plus one OpenCode participant can collaborate in a local peer room:
  human @mentions, A delegates to B, result returns as artifact/message.
- Existing OpenCode chats/rosters/teams/schedules unchanged (regression tests).
- Gates green.

### Slice 2 — Codex native adapter (next harness)

Spike first (1–2 days): choose `@openai/codex-sdk` (0.180.0) vs thin `codex app-server`
JSON-RPC; verify installed Codex login/subscription works without API keys; inspect
`codex app-server` methods for thread/start|resume, turn/start, turn/steer, interrupt,
approvals, models.

Deliverables:
- `codex-native` adapter: probe and launch (PATH + Windows app-bundle discovery), stream
  normalized events, steer, approvals, cancel/interrupt, resume by thread id, model catalog,
  reasoning/fast settings; Windows process-tree cleanup.
- Expose `delegate` (host tool/MCP) to Codex sessions.
- Peer room can hold OpenCode + Codex + fake participants; capability-gated UI.
- Tests: normalizer/unit tests; integration test with installed Codex behind an env gate;
  process-cleanup test.

Acceptance:
- In a local peer room an OpenCode participant delegates to Codex; Codex edits in its
  workspace and returns an artifact; reload resumes Codex thread; killing app leaves no
  child processes; Codex uses existing login (no OPENAI_API_KEY required).
- `pnpm gates` green.

### Slice 3 — Minimal ACP client adapter

Deliverables:
- `acp` adapter using `@agentclientprotocol/sdk` (2.16.x): stdio launch profiles
  (command/args/env), `initialize` capability negotiation, `session/new`, optional
  `session/load|resume|list|close`, `session/prompt`, `session/cancel`, `session/update` →
  normalized events, `session/request_permission` → approval flow; optional client methods
  `fs/read_text_file`, `fs/write_text_file` (scoped to session workspace), later terminal
  methods; capability-gated `session/set_mode` + `session/set_config_option` (model/reasoning);
  busy input queues (no portable steer).
- Profile registry (user-configurable) + fixture ACP server in tests; one real ACP agent
  smoke test (e.g. installed Cursor/Grok/Agy) behind env gate.
- `delegate` for ACP agents via host MCP/stdio bridge.

Acceptance:
- A real ACP agent participates in a peer room alongside OpenCode or Codex; permission
  request surfaces in the same approval UI; capabilities hide unsupported controls.
- Gates green.

### Slice 4 — Remote participants (OpenCode server + A2A client)

Deliverables:
- Remote OpenCode: adapter config with `baseUrl` + auth/password headers, reusing existing
  OpenCode connection/client behaviour; works as a peer participant from another machine
  (test against local `opencode serve` exposed on loopback first).
- `remote-a2a` participant using `@a2a-js/sdk` (1.3.x) JSON-RPC client:
  card fetch, SendMessage/SendStreamingMessage, GetTask, CancelTask, SubscribeToTask;
  `contextId/taskId` mapping; input-required/auth-required surfaced; auth config from settings.
- A2A client sends `A2A-Version: 1.0`; v1 only; handles coarse status updates and final
  artifacts (no token deltas). Local loopback test server doubling as eve-channel-shaped
  fixture; optional live test against a self-hosted `eve dev` agent if configured.

Acceptance:
- Peer room supports a local icon/harness plus a remote OpenCode server plus an A2A remote
  agent; delegate to A2A remote creates a task, streams status, returns artifact; input-required
  prompt can be answered; cancel works; auth headers only from credential/config store.
- Gates green.

### Slice 5 — A2A server boundary (expose Agent_ agents/teams)

Deliverables:
- A2A v1.0 JSON-RPC server (`@a2a-js/sdk`) optionally enabled in Settings; `GET
  /.well-known/agent-card.json` per exposed agent/team; routes for SendMessage,
  SendStreamingMessage, GetTask, ListTasks, CancelTask, SubscribeToTask; binding of
  contextId ↔ Agent_ room/session, task ↔ turn; approvals/questions as `input-required`.
- Auth: disabled/loopback only by default; bearer token / configurable auth for LAN/remote.
- Renderer/IPC to configure exposed agents and copy card URL; docs.

Acceptance:
- External `@a2a-js/sdk` client (and a second Agent_ `remote-a2a` participant) can discover
  the card, run a task, stream status, complete with artifact, cancel; unauthenticated remote
  access refused; gates green.

### Slice 6 — Sandbox and workspace providers (expansion)

Deliverables (incremental; not all in one go):
- `WorkspaceRef`/sandbox seam finalised; local workspace policy explicit (path confinement;
  shared vs per-participant worktree).
- Container provider (Docker/Podman): run ACP agents via `docker exec -i` stdio, mount/copy
  workspace, env/credential injection; native local CLI harnesses can optionally run in a
  container runner later.
- Evaluate remote JS/VM lane: only if needed, add a thin AI SDK `HarnessAgent` sandboxed lane
  (e.g. just-bash / Vercel Sandbox) as a separate adapter; not a dependency of slices 0–5.
- Optional OpenCode A2A facade (expose OpenCode server as A2A) for external orchestrators.

Acceptance:
- An ACP agent in a container completes a task against a mounted workspace with approvals
  mediated by the host; local runs unaffected; packaging/build verified on Windows.

### Slice 7 — Later harness breadth (as needed)

- Claude Code native lane (stream-json / Agent SDK), Pi / Pi Durable, additional ACP
  profiles; reuse capability contract and normalizer tests; only after slices 1–4 are solid.

## 5. Repository notes and guardrails

- New code in `src/main/harness/` and `src/shared/harness/` (naming to be finalised against
  existing `src/shared` structure); keep modules small (gates enforce size/docs/imports).
- New runtime deps only when justified: `@agentclientprotocol/sdk`, `@a2a-js/sdk`,
  `@openai/codex-sdk` (or none for Codex if raw JSON-RPC is chosen); follow existing
  dependency and packaging verification.
- Electron main process only; no Node/Codex/ACP code in renderer. Preload/IPC contracts go
  through shared zod-validated handlers as existing code does.
- Do not touch existing `OpenCodePort`, `ChatRunner`, `ChatRegistry`, `ScheduleRunner`
  behaviour for legacy chats; new fields optional with defaults.
- Before creating new components/hooks/utilities: run the anti-slop reuse finder and gates per
  `AGENTS.md`; UI work follows `docs/UI.md` and repo-owned gates.
- Tests: Vitest for pure modules/normalizers/store; process integration tests behind env
  flags; no network/paid model calls in default test run.
- Experimental branch only: `experimental/harness-orchestrator`; keep commits per slice;
  kit upgrades stay isolated commits.

## 6. Risks and mitigations

| Risk | Mitigation |
|---|---|
| Protocol/process edge cases (JSON-RPC framing, Windows process trees, resume) | Thin adapters, explicit tests; study Alook's adapter tests/contracts for cases; reuse agent-driver ideas without vendoring |
| ACP capability variance | Capability flags + queue fallback + hide unsupported UI; fixture server tests |
| A2A/eve simplicity (coarse updates, one task per context, v1 only) | Map to our Task model; don't rely on token streaming; document limitations in UI |
| Scope creep across many harnesses | Freeze slices; Codex + ACP only for now; fake adapter for everything else |
| Breaking existing chats | Legacy path untouched, feature flag, regression tests |
| Electron bundling/size for SDKs | Verify build after each added dependency; prefer zero-dep adapters where reasonable |
| Duplicate transcripts/sources of truth | Our event log is UI source; native store only for resume; reconcile approvals on reconnect |

## 7. Open decisions before coding

1. Default peer-room workspace policy: shared worktree for all participants vs per-participant
   worktree/clone with artifacts (recommend per-participant for mixed/remote; allow shared for
   local-only rooms).
2. `delegate` default: async task + inbox notification (recommended) vs blocking tool call;
   likely support `wait` option for short calls.
3. Codex implementation after spike: `@openai/codex-sdk` vs raw `codex app-server` JSON-RPC.
4. Whether Slice 1 includes minimal renderer room UI or stays IPC/test-only until Slice 2.
5. Whether A2A server exposure (Slice 5) ships in this branch or is deferred to a follow-up;
   remote A2A client (Slice 4) is higher priority.
6. Whether container sandbox is in-branch (Slice 6) or the branch stops after remote A2A.

## 8. Definition of done for the experiment

- Create/participate in a peer room mixing OpenCode, Codex and an ACP agent locally; agents
  delegate tasks to each other via a `delegate` tool; results arrive as artifacts/messages;
  approvals work; reload resumes sessions; legacy chats untouched.
- Connect remote participants over native remote OpenCode and A2A (eve channel-compatible);
  expose an Agent_ agent over A2A (if Slice 5 in scope).
- Gates and tests green; documented capability matrix and limitations.
