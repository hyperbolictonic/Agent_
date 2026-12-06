# Schedules roadmap — report modes, pruning, and a run log

Status: phases 1–4 shipped, tool-backed schedules (phase 6) shipped; agent-authored
schedules (phase 5) next. Last updated: 2026-12-06.

## Goal

Make recurring agent work cheap to keep and easy to audit:

1. Bound the number of sessions a schedule leaves behind.
2. Make **notify** the default way a run reaches another session: an app-side
   log event, no model turn.
3. Keep **message** as an explicit opt-in for when the target agent should act
   on the result.
4. After 1–3, move run history out of session transcripts into a database-backed
   log.

Non-goals for this roadmap: workflow sequencing, OS schedulers, remote execution,
or a notification centre with email/push. The in-app log and badges only.

## Decisions

| Decision         | Choice                                                        | Why                                                                                                    |
| ---------------- | ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| Report modes     | `notify` (default), `message`, `none`                         | Notification is token-free and has no agent side effects; messaging stays available for "act on this". |
| Notify delivery  | App-side log event + link to the schedule log                 | No prompt, no model call, no target-context growth.                                                    |
| Message delivery | Wrapped prompt into the chosen session, current behaviour     | The target agent can respond; explicitly opt-in and labelled as such.                                  |
| Log ownership    | The schedule owns its current session and its rotated history | Report targets are normal user sessions and are never pruned.                                          |
| Retention        | Active session + configurable number of rotated sessions      | Bounded storage with a simple, predictable rule.                                                       |
| Log storage      | SQLite (`schedules.db`) via `node:sqlite` in main             | Transcript-free history stays queryable and survives pruning.                                          |
| Schedule storage | `schedules.json` definitions; run log in SQLite               | Definitions stay small and hand-editable; history gets the database.                                   |

## Phase 1 — pruning and retention

**Outcome:** rotation no longer grows session count without limit.

- Add `sessionRetention` to a schedule: keep the active session plus the last
  N rotated sessions. Default 3; options 1, 3, 5, 10.
- Track `retiredSessionIDs` on the schedule. When a run creates a replacement
  (rotation, missing session, or cleared agent/project), move the old session
  into retired history.
- After a successful run, prune retired sessions beyond retention:
  - remove the OpenCode session;
  - remove its chat link if it has one;
  - keep the run metadata (later the DB row).
- Never prune the active session, a report target (`reportSessionID`), or a
  session still running.
- Deleting a schedule asks whether to delete its current and retained sessions.
- Surface the retention setting in the schedule modal next to rotation.

Acceptance:

- A schedule rotated repeatedly never holds more than `1 + sessionRetention`
  sessions.
- Pruning removes only sessions owned by that schedule.
- A report target survives pruning untouched.
- Retention changes apply on the next run, not retroactively mid-run.

## Phase 2 — notify mode

**Outcome:** the default report is a zero-token notification.

- Add `reportMode: 'notify' | 'message' | 'none'`; default `notify` when a report
  target is chosen, otherwise `none`.
- `notify` records a log event against the schedule and the chosen session:
  - timestamp, status, short summary, link to the schedule's session;
  - no `prompt()` call, so no model turn and no target-context growth.
- Show an unread indicator on the target session row / project column and an
  entry in the schedule's own view; opening it clears the indicator.
- Keep the event list bounded in `schedules.json` for now (for example the last
  100 events per schedule).
- The schedule's own session remains the detailed transcript and rotates
  independently; notifications always point at the schedule, not a snapshot
  session ID, so rotation does not break the link.

Acceptance:

- A run with `reportMode: notify` performs no target `prompt()`.
- The target session shows a notification and opens the schedule log.
- No token usage is attributable to notifications.
- Turning notify off leaves the target unchanged.

## Phase 3 — message mode

**Outcome:** the current behaviour is explicit and safe.

- `message` posts the wrapped report into the target session exactly as today.
- Label the option with its cost: it starts a turn in the target session.
- Refuse or warn when the target is busy; keep per-run delivery status.
- `none` keeps the reply only in the schedule's own session.
- Report mode and target live together in the modal; switching to `none` clears
  the target or leaves it dormant.

Acceptance:

- `message` produces the wrapped report and a target reply, as verified today.
- `notify` and `none` produce no target model call.
- A failed delivery is visible on the schedule, not only in the log.

## Phase 4 — database-backed run log

**Outcome:** history survives pruning and is queryable without transcripts.

- Add SQLite in main (one connection, migrations, no renderer access).
- Tables:
  - `schedule_runs`: id, scheduleID, sessionID, startedAt, finishedAt, status,
    summary, reportMode, reportTargetID, reportStatus, error.
  - `schedule_sessions`: scheduleID, sessionID, startedAt, retiredAt, prunedAt.
  - `schedule_notifications`: id, scheduleID, runID, targetSessionID, createdAt,
    readAt.
- Migrate existing `schedules.json` run fields on first launch; keep schedule
  definitions in JSON or move them too (decide during phase 4).
- Add a run-history panel under Schedules (status, duration, summary, link to the
  session) and a notification list.
- Pruning now removes transcripts but keeps `schedule_runs` rows.
- Retention controls rows as well as sessions (for example keep 100 runs or 90
  days).

Acceptance:

- History survives deleting/pruning sessions.
- Queries do not scan JSON files.
- No schema or database code reaches the renderer.

## Phase 5 — agent-authored schedules

**Outcome:** an agent can create or adjust a schedule through the same guarded
path the UI uses, like agents creating agents or projects.

- Expose schedule create/update/pause as an app tool or MCP action, not raw file
  editing, so cron and project/agent validation stay authoritative.
- Require an explicit user-visible confirmation before an agent creates a job
  that will run unattended.
- Keep permissions and auditability: who created it, which session asked, and
  what the job will do.
- Apply the same pattern later to agent/project creation if those tools do not
  already exist.

Acceptance:

- An agent can request a schedule and the UI shows the validated proposal.
- Nothing is scheduled without confirmation.
- Manual and agent-created schedules share one store and one runner.

**Implemented:** the `schedules` client-MCP server exposes one tool, `propose`,
for an agent prompt or a toolbox tool. It validates the name, cron and reason,
resolves the agent from an explicit `botID`, then the asking chat, then the
session's own workspace, then the only agent, and stores a pending row in
`schedules.db`; it never writes a schedule and never echoes the prompt or tool
input. The tool mode pins an existing, non-archived tool to its current version
(or a matching explicit pin), keeps the JSON input, skips agent resolution and
refuses a missing tool with a pointer to `toolbox_propose`. A pending pin can be
moved to the current version through `repin`; the review shows the pinned and
current versions, and Create stays disabled with a **Use vN** action until the
pin is updated. Approval blocks while the pin is stale. The Schedules header's counted **Proposals** button opens a `review`
dialog with the agent or tool, project, cadence and next run, report style, the
full prompt or tool input and reason, the calling session and the cost estimate.
Approve runs the scheduler's own create with `createdBy.sessionID`; reject
writes nothing. Both go through the shared confirm shell, and the schedule list
refreshes on the decision. Proposal rows keep the audit trail after either
outcome.

## Phase 6 — tool-backed schedules (later)

**Outcome:** a deterministic schedule runs a toolbox tool instead of a model.

The script format, runtimes, discovery and versioning now live in
`docs/ideas/toolbox.md`. A schedule references a tool by id; it does not store a
private copy of the code.

Flow:

1. A schedule starts as an agent prompt, as today.
2. **Turn into a tool** runs the toolbox reuse check, proposes a tool, and the
   user confirms and tests it. Nothing is converted silently.
3. The schedule switches to `runKind: 'tool'` with the tool id and a pinned
   version or `latest`.
4. Runs execute the tool with the bundled Node or the platform shell, capture
   stdout/stderr/exit/duration, and record the tool version and hash.
5. The output uses the same notify/message report path as an agent run; no model
   call is made for the schedule.
6. A prompt or tool change marks the link stale; the next run asks for review.
7. A failed tool is visible on the schedule. Fallback to the agent is opt-in and
   recorded.

Acceptance:

- A schedule runs a tool with zero model tokens and logs tool id, version, hash,
  exit code, duration and output.
- An archived, deleted or updated tool cannot silently run a different version;
  the schedule is marked stale and asks for review.
- Deleting a referenced tool is blocked until the schedule is repointed or
  paused.
- The pre-save estimate shows tool mode at roughly `$0/run` plus the one-time
  creation and test cost.
- Reuse discovery prevents a second tool for the same deterministic job unless
  the user explicitly overrides it.
- Agent-authored schedules (phase 5) can propose a tool through the same confirmed
  path.

**Implemented:** `runKind: 'tool'` with `toolID`, a pinned `toolVersion` and a
JSON `toolInput`; a run creates no session, uses the project folder as its
working directory, and records kind/tool/version/hash/exit/duration/output in
`schedule_runs`. A pin that no longer matches the tool's version records
`skipped` with both versions named and never executes; the row carries a
**Pin moved** badge, the full reason, and a Review action. Missing and archived
tools fail the same way. The estimate returns `$0` and only states the cadence.
Archiving an enabled schedule's tool is refused with the schedule names; a paused
schedule does not block. Notify/message reports are unchanged. An agent schedule
has a **Turn into a tool…** action: it opens the toolbox create form with the
schedule's name and prompt, runs the reuse check, and only a saved or matched
tool repoints the schedule to a pinned tool run.

**Not yet:** automatic code generation from the prompt (the form still needs the
entry code) and a test-run step inside the conversion before it repoints.

## Current state

- [x] Schedules, cron, one persistent session per schedule, rotation.
- [x] Optional report target with wrapped message (the future `message` mode).
- [x] Project association and project-folder execution.
- [x] Tray-resident scheduling (opt-in).
- [x] Phase 1: pruning and retention.
- [x] Phase 2: notify mode.
- [x] Phase 3: message mode and explicit mode UI, plus visible report-delivery failure.
- [x] Phase 4: SQLite run log (`node:sqlite`), imported legacy history, and a
      database-backed log dialog. Schedule definitions stay in JSON.
- [x] Cost controls: per-run cost/tokens in `schedule_runs`, a pre-save
      per-run/per-month estimate, and fresh sessions by default.
- [x] Phase 5: agent-authored schedules — the `schedules_propose` bridge tool
      queues a validated proposal, and the Schedules review dialog approves it
      through the scheduler's create (with `createdBy.sessionID`) or rejects it
      without writing anything.
- [x] Phase 6: tool-backed schedules — a run executes a pinned toolbox tool with
      no model call, logs tool id/version/hash/exit/output, skips on a moved pin,
      and blocks archiving a referenced tool. A guided **Turn into a tool**
      action prefills the create form and repoints on save; writing the entry
      code is still manual.

Also shipped outside the phase list: a human-friendly repeat builder
(minutes / every-N-hours / hourly / daily / weekdays / weekly with several days
/ monthly with several days), with raw cron as the last option. The list and
the form both show a plain-language summary of the cadence.
