# Schedules roadmap — report modes, pruning, and a run log

Status: phases 1–4 shipped; phase 5 next. Last updated: 2026-12-04.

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

## Phase 5 — agent-authored schedules (later)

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

## Phase 6 — script-backed schedules (later)

**Outcome:** a deterministic schedule stops paying for a model on every run.

Some prompts are really a small program: fetch a feed, parse a file, transform
data, render a report, check a condition. Running an agent for that every hour is
waste. The schedule should be able to compile the prompt into a script once, then
execute the script on each cadence with no model call.

Flow:

1. A schedule starts as an agent prompt, as today.
2. During a run (or from an explicit **Turn into a script** action), the agent may
   propose a script when the work is deterministic and self-contained. It returns
   the full script and a one-time estimate for producing it.
3. The UI shows the script, its inputs/outputs, and the confirmation. Nothing is
   converted silently.
4. The confirmed script is stored and versioned with the schedule (for example
   `schedules/<id>/run.mjs` plus a hash and the prompt version it came from).
5. Later runs execute the script in the schedule's directory, capture stdout,
   stderr, exit code and duration, and report exactly like an agent run. The run
   row records `kind: 'script'`, the script path/hash, and the output summary.
6. A prompt or script change marks the stored script stale; the next run asks to
   re-confirm rather than silently using either version.
7. A failed script is visible on the schedule. Fall back to the agent once only
   when the user has enabled that, and record which path ran.

Runtime:

- **Node is the default.** Electron already ships its own Node, so the script
  runner uses `process.execPath` with `ELECTRON_RUN_AS_NODE=1` (and without
  Electron's other switches). No system Node is required.
- **Shell where it is better suited.** `.ps1`, `.sh`, `.cmd` and `.bat` scripts
  run through the platform shell the terminal already prefers (pwsh or Windows
  PowerShell, `$SHELL` on Unix, `cmd.exe` as the fallback), in a non-interactive
  mode with the script path and arguments.
- The file extension selects the runtime; the confirmed script records
  `runtime: 'node' | 'shell'`. Node scripts run with the schedule's directory as
  `process.cwd()`, the terminal's cleaned environment, and a timeout plus an
  output cap. Node mode has Node built-ins but no Electron APIs.
- The app never downloads or depends on an external Node for this.

Safety:

- A script is arbitrary code, like a terminal command. Conversion and every
  subsequent edit require an explicit confirmation.
- It runs with the same workspace/project permissions as the schedule, not more.
- The script and its diff are shown before confirmation; the hash is recorded per
  run so a log entry can be tied to exactly what ran.
- The schedule can always be switched back to **Agent prompt**.

Acceptance:

- A prompt can be converted to a confirmed script; following runs make no model
  call and spend no tokens.
- A Node script runs on the bundled Node with no system Node installed; a shell
  script runs through the platform shell the terminal uses.
- The run log shows kind, script hash, exit status, duration, and an output
  summary, and still links to a transcript when an agent run produced one.
- A failing or stale script is visible and never falls back silently.
- The pre-save estimate shows script mode at roughly `$0/run` plus the one-time
  build cost.
- Agent-authored schedules (phase 5) can propose a script through the same
  confirmed path.

Open questions: where scripts live (app data vs project repo), network/secrets
policy, and whether conversion is always user-initiated or the agent may propose
it on the first run.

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
- [ ] Phase 5: agent-authored schedules, with confirmation.
- [ ] Phase 6: script-backed schedules — compile a deterministic prompt into a
      confirmed, versioned script and run that instead of the model.

Also shipped outside the phase list: a human-friendly repeat builder
(minutes / every-N-hours / hourly / daily / weekdays / weekly with several days
/ monthly with several days), with raw cron as the last option. The list and
the form both show a plain-language summary of the cadence.
