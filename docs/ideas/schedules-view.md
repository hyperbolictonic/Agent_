# Schedules view — UI specification

## Placement and architecture (decided)

**User job:** create and manage recurring prompts that start fresh sessions for an app agent.

Register a required, default-enabled `schedules` module in
`src/renderer/src/plugins/builtin.ts` with view order **20** (between Projects
at 15 and Agents at 40) and a calendar/clock icon.

This shell renders contributed views in the **navigation column** and switches
the **main pane** explicitly in `App.tsx` (agents already do this). So:

- Sidebar contribution (`SchedulesView`): a compact `SidebarGroup` with a
  **New schedule** item and a short hint. It is the nav entry, not the manager.
- Main pane (`SchedulesManager`): the full page with header, description,
  **New schedule**, the schedule list, row actions, and dialogs.
- Wire `sidebarView === 'schedules' ? <SchedulesManager /> : …` in `App.tsx`,
  alongside the existing `agents` branch.
- Add `@surface view.schedules - Manage recurring agent prompts and their run status.`
  to the view component (and `@surface` on any new dialog/surface).

Scope: list, create/edit, enable/pause, run now, delete, last/next run status.
Schedules may optionally belong to a project; that association is shown in the
schedules list and in the project's navigation column. No workflows, run
history, notifications, cron-builder dependency, or OS scheduler integration.

## Project association

- `Schedule.projectID: string | null`; null means **Standalone**.
- Create/edit dialog gets a **Project** `EnumSelect` after Agent: **Standalone**
  (`null`) plus every project from `useProjectStore`.
- List rows show the project name or **Standalone** in `MetaText`, no new
  colours.
- Projects view column 1 shows each project's attached schedules in a
  **Schedules** sub-section beneath its sessions: clock icon, name, next-run /
  paused / starting status. Clicking opens that schedule's edit dialog and
  switches the view to Schedules. Standalone schedules never appear there.
- Deleting a project detaches its schedules (they stay, as Standalone) unless
  the delete dialog chooses to delete them.
- A shared `stores/schedule-store.ts` owns the schedules list and the single
  `schedules:changed` subscription so both views read the same data.
- **Project runs execute inside the project folder.** The run creates or reuses
  the schedule's own session (`directory = project.folder`), writes the
  project's managed config/roster, and links a chat record to the project, so
  the session appears with the project's sessions and as a normal session.
  Standalone runs stay in the agent's workspace.
- **Session per run.** By default every run starts a fresh session, so its cost
  does not grow with earlier runs. The session still uses the `Scheduled · name`
  title, and a missing session is recreated on the next run.
- **Report target.** An optional session receives the run's reply after it
  finishes, wrapped as `**Scheduled · {name}** finished at {time}` plus the
  reply. With no target, the reply simply stays in the schedule's own session.
- **Session policy.** Every run (default, cheapest) / Keep one session / rotate
  after 7, 30 or 90 days. Retention keeps the active session plus the last N
  retired sessions for inspection and prunes the rest; the run rows survive in
  SQLite. A report target is never pruned.

## Project delete dialog

Deleting a project is one dialog that decides what happens to everything:

- Title **Delete project?**, description names the project and states that its
  folder and files stay on disk.
- **Sessions** and **Schedules** rows each count what the project owns and
  offer **Keep … (become standalone)** (default) vs **Delete …**.
- With no sessions/schedules, show a short “None” line instead of a control.
- Confirm is destructive, pending-disabled, stays open on failure with
  **Could not delete {name}.**, and restores focus on close.
- Keeping sessions unlinks the project's chats and leaves the transcripts and
  folder intact; deleting sessions removes the sessions too. Keeping schedules
  detaches them; deleting schedules removes their records.

## Page and hierarchy

Follow `src/renderer/src/components/agents/agent-manager.tsx`:

- `PageColumn` from `components/common/layout.tsx`.
- Header: `flex h-12 shrink-0 items-center border-b border-border/60 px-6`
  with `SidebarTrigger`.
- Title + one-line explanation left, **New schedule** button right.
- Body: `min-h-0 flex-1 overflow-y-auto`; inner
  `mx-auto w-full max-w-3xl px-6 py-6`.

Eye order: page title / New schedule → name and enabled → agent, cadence,
next/last run → actions and failure detail.

### List

Semantic list, sorted by name (case-insensitive, id tie-breaker), compact rows
separated by `border-border` lines or `gap-2`; not dashboard cards. Row:

1. `Title` with the name, truncated visually, full name on hover for pointer
   and keyboard (tooltip), never an outer row button.
2. `ToggleSwitch`, accessible name **“Enable {name}”**, checked from `enabled`.
3. Agent identity: `AgentAvatar` (`size="sm"`) + bot name.
4. Cadence: the preset label for an exact preset match, else the raw cron in
   `font-mono`; alongside it **Next: {relative}**.
5. **Last: Started/Failed/Skipped · {relative}** or **Never run**.
6. Actions `DropdownMenu` opened by `Button variant="ghost" size="icon-sm"`,
   named **“Actions for {name}”**: **Run now**, **Edit**, **Delete**.

Use `MetaText` (`text-xs leading-4 text-muted-foreground`), `Grow`, and the
existing `rounded-lg border border-border` row pattern. A failure renders
`lastError` below the status in `text-destructive`, one line truncated, with a
tooltip that works on pointer **and keyboard focus** (use `text-destructive
underline-offset-2 focus-visible:underline` on a focusable element or the
existing tooltip trigger pattern).

Narrow windows: wrap metadata and controls onto extra lines; keep controls
full-width; body scrolls, never the page horizontally. Long prompts are not
shown in rows.

### Empty, loading, errors

- Initial load: **Loading schedules…**, never an empty list.
- Empty: **No schedules yet.** + **“A schedule starts a fresh agent session on
  a cron cadence.”** + **New schedule**.
- No app agents: disable both create buttons and show adjacent visible reason
  **“Create an agent before adding a schedule.”** (App bots only, never
  read-only OpenCode agents.)
- Fetch failure: keep previously loaded rows, show **“Could not load
  schedules.”** with **Retry**; never show an error as empty.
- `schedules:changed` push: refetch, keep visible rows during refresh,
  unsubscribe on unmount, and ignore stale responses (request generation).

## Create/edit dialog

Use `CreateDialog` from `components/common/create-dialog.tsx` for both modes,
with `contentClassName` widening it and
`max-h-[calc(100vh-2rem)] overflow-y-auto`. Retain its title, description,
footer, Escape and focus handling. Verify focus returns to the trigger after
close; initial focus on Name. Never close during save; keep fields on errors.

Compose with `LabeledField`, `HintText`, `Input`, `Textarea`, `EnumSelect`,
`ToggleSwitch`. Associate labels explicitly (`as="label"` / `aria-label` /
`aria-describedby`). Textarea uses proportional `text-sm`; only cron is
monospace.

Field order:

1. **Name** — required, reject whitespace-only.
2. **Agent** — picker of app bots; preselect only when exactly one exists.
3. **Prompt** — multiline, required, min four visible lines, scrolls.
4. **Preset** — `EnumSelect`:
   - Every 15 min → `*/15 * * * *`
   - Hourly → `0 * * * *`
   - Daily 09:00 → `0 9 * * *`
   - Weekdays 09:00 → `0 9 * * 1-5`
   - Weekly Monday 09:00 → `0 9 * * 1`
   - Custom
5. **Cron expression** — editable raw five-field input, hint
   **“Five fields · local time”**. A preset writes its exact expression; raw
   editing selects the exact preset or Custom. Custom leaves the expression.
   New defaults to Hourly, enabled.
6. **Next run** preview.
7. **Enabled** switch, default on.

Edit pre-fills everything. If the agent was deleted, show **“Agent
unavailable”** and require an existing agent; never silently substitute.

### Validation and preview

- Use the human-friendly repeat builder first: every N minutes, hourly, daily,
  weekdays, weekly (weekday + time), monthly (day + time), or **Custom cron** for
  a raw five-field expression. The generated cron is shown under the controls.
- Validate through `nextScheduleRun(cron)` after a short debounce; no second
  cron parser in the renderer.
- `null` → **invalid expression**; rejected call → **preview unavailable**;
  neither is saveable.
- Track request identity so a stale response cannot validate a newer input.
- Pending: **“Checking schedule…”** and Save disabled.
- Preview: **“Next run: {relative}”**, absolute local time in a
  keyboard-accessible tooltip. Invalid input sets `aria-invalid` and
  `aria-describedby` and announces politely.
- Save disabled when required fields are empty, agent unavailable, validation
  pending/invalid, or saving. Show **“Saving…”**. API failure keeps the dialog
  open with a named inline alert.
- Enter submits from single-line inputs; Enter in the textarea inserts newline.
- Paused schedules may show a theoretical form preview; the list shows
  **Paused**.

### Cost

- The form shows a debounced pre-save estimate under the repeat builder:
  **~$0.004 per run · $0.12/month · 30 runs/month**.
- History first: if the agent has priced scheduled runs, average the latest 20.
  Otherwise use the resolved model's standard price tier with a 12k-token base
  prompt and 500 output tokens; cache only when the cadence is under 5 minutes.
- If the model has no price, show the run count and **Pricing unavailable for
  this model**; an invalid cron shows no estimate.
- A message report adds a turn in the target session; the estimate says so.
- The log shows each run's cost and token counts, and the total for the loaded
  history. A run that reports no usage shows no cost, never `$0.00`.

### Reporting

- **Report to session** picks a target; **Report style** chooses:
  - **Notify only** (default): a silent, token-free log event on the target.
  - **Send as a message**: the wrapped report opens a turn in the target.
  - **Off**: no report; the reply stays in the schedule's own session.
- Notifications are bounded to the latest 100 per schedule and show as unread
  markers on the schedule and target session. Opening the log marks them read.
- The log dialog reads the SQLite run log (not the schedule JSON): every run,
  newest first, with status, relative start, duration, cost, tokens, reply
  summary, report outcome, and an **Open session** link to the schedule's log
  session. Runs with no report target still appear, so history does not depend
  on reporting.
- Only the database code lives in main; the renderer calls
  `listScheduleRuns(id)` and never sees schema or SQL.
- History is bounded to the latest 100 runs and 100 notifications per schedule.
  Pruning transcripts keeps the run rows, and each session row records when it
  was retired or pruned.

## Timing, execution, mutations

Relative local times, refreshed at least once a minute while mounted. Use
platform `Intl.RelativeTimeFormat` if no existing formatter is found; no new
dependency. Absolute tooltips use `toLocaleString()`.

- Enabled + `nextRunAt != null`: **Next: {time}**.
- Disabled: **Paused**.
- Enabled + `nextRunAt == null`: **Next run unavailable** (never stale data).
- No status/timestamp: **Never run**; status without timestamp: status only.
- `started` means the start was recorded, **not** completion.
- `running` means a run is active for this schedule: show **Running…** and
  disable Run now. The guard is held until the session finishes, so two runs
  never share one session.
- Run now works on paused schedules without changing `enabled`; disable while
  that row is pending, `running`, or the agent is missing. Success shows
  **“Run requested.”** until the next authoritative refresh; rejection shows
  **“Could not run {name}.”** in the row.
- Toggle disables only that switch during its update, preserves the
  authoritative value until success, shows **“Could not update {name}.”** on
  failure, and refetches after mutation.
- A new failure while mounted gets a concise `role="alert"`; pre-existing
  failures do not re-announce. `lastError` is plain text, never HTML.
- Stale/deleted jobs and mutation failures never clear other rows.

## Delete

Use `ConfirmDialog` from `components/settings/confirm-dialog.tsx`, destructive:

- Title **Delete schedule?**
- Description **“Delete ‘{name}’? Existing sessions are kept.”**
- Buttons **Cancel**, **Delete schedule**.

If `ConfirmDialog` cannot express pending/disabled, extend that shared
primitive minimally so confirm cannot submit twice and the dialog stays open on
failure. Show **“Could not delete {name}.”** while retaining the target. On
cancel restore focus to the row action; after delete focus the next row action,
previous row action, or New schedule.

## Tokens and states

Reuse `bg-background`, `bg-popover`, `text-foreground`,
`text-muted-foreground`, `border-border`, `text-destructive`, `bg-primary`,
`ring-ring`. Layout: `Stack gap-3`, fields `gap-1`, row content `gap-2`;
standard buttons/inputs 32px (`h-8`), compact menu trigger 28px (`size-7`).
Use the existing `components/common/toggle-switch.tsx` (no `ui/switch.tsx`);
add the standard `focus-visible:border-ring focus-visible:ring-3
focus-visible:ring-ring/50` treatment to it if missing. Do not introduce new
colours. Disabled controls keep visible reasons.

## Labels (`app.config.json`)

Use `label()`; reuse `common.cancel`, `common.create`, `common.save`.

| Key                            | English                                                                         |
| ------------------------------ | ------------------------------------------------------------------------------- |
| `module.schedules.name`        | Schedules                                                                       |
| `module.schedules.summary`     | Recurring prompts for your agents.                                              |
| `module.schedules.detail`      | Create and manage recurring agent sessions, their cadence, and run status.      |
| `schedules.title`              | Schedules                                                                       |
| `schedules.description`        | Run agent prompts on a recurring schedule.                                      |
| `schedules.new`                | New schedule                                                                    |
| `schedules.empty.title`        | No schedules yet.                                                               |
| `schedules.empty.description`  | A schedule starts a fresh agent session on a cron cadence.                      |
| `schedules.noAgents`           | Create an agent before adding a schedule.                                       |
| `schedules.loading`            | Loading schedules…                                                              |
| `schedules.loadError`          | Could not load schedules.                                                       |
| `schedules.retry`              | Retry                                                                           |
| `schedules.actionsFor`         | Actions for {name}                                                              |
| `schedules.enableFor`          | Enable {name}                                                                   |
| `schedules.runNow`             | Run now                                                                         |
| `schedules.runRequested`       | Run requested.                                                                  |
| `schedules.edit`               | Edit                                                                            |
| `schedules.delete`             | Delete                                                                          |
| `schedules.create.title`       | New schedule                                                                    |
| `schedules.edit.title`         | Edit schedule                                                                   |
| `schedules.form.description`   | Each run starts a fresh session in the agent’s workspace and sends this prompt. |
| `schedules.form.name`          | Name                                                                            |
| `schedules.form.agent`         | Agent                                                                           |
| `schedules.form.chooseAgent`   | Choose an agent                                                                 |
| `schedules.form.prompt`        | Prompt                                                                          |
| `schedules.form.preset`        | Preset                                                                          |
| `schedules.form.cron`          | Cron expression                                                                 |
| `schedules.form.cronHint`      | Five fields · local time                                                        |
| `schedules.form.enabled`       | Enabled                                                                         |
| `schedules.form.saving`        | Saving…                                                                         |
| `schedules.preset.quarterHour` | Every 15 min                                                                    |
| `schedules.preset.hourly`      | Hourly                                                                          |
| `schedules.preset.daily`       | Daily 09:00                                                                     |
| `schedules.preset.weekdays`    | Weekdays 09:00                                                                  |
| `schedules.preset.weekly`      | Weekly Monday 09:00                                                             |
| `schedules.preset.custom`      | Custom                                                                          |
| `schedules.preview.checking`   | Checking schedule…                                                              |
| `schedules.preview.next`       | Next run: {time}                                                                |
| `schedules.preview.invalid`    | Enter a valid five-field cron expression.                                       |
| `schedules.preview.error`      | Could not check this schedule. Try again.                                       |
| `schedules.next`               | Next: {time}                                                                    |
| `schedules.nextUnavailable`    | Next run unavailable                                                            |
| `schedules.paused`             | Paused                                                                          |
| `schedules.neverRun`           | Never run                                                                       |
| `schedules.last`               | Last: {status} · {time}                                                         |
| `schedules.lastWithoutTime`    | Last: {status}                                                                  |
| `schedules.status.started`     | Started                                                                         |
| `schedules.status.failed`      | Failed                                                                          |
| `schedules.status.skipped`     | Skipped                                                                         |
| `schedules.status.starting`    | Starting…                                                                       |
| `schedules.agentUnavailable`   | Agent unavailable                                                               |
| `schedules.runError`           | Could not run {name}.                                                           |
| `schedules.updateError`        | Could not update {name}.                                                        |
| `schedules.saveError`          | Could not save schedule. Try again.                                             |
| `schedules.delete.title`       | Delete schedule?                                                                |
| `schedules.delete.description` | Delete ‘{name}’? Existing sessions are kept.                                    |
| `schedules.delete.confirm`     | Delete schedule                                                                 |
| `schedules.delete.error`       | Could not delete {name}.                                                        |
| `schedules.absoluteLocal`      | {time} · local time                                                             |

## Boundaries

Under `components/schedules/`:

- `SchedulesView` (sidebar nav contribution)
- `SchedulesManager` (main page composition)
- `ScheduleRow` (one row)
- `ScheduleDialog` (create/edit form)
- `use-schedules` (fetch, subscription, mutation state)
- `schedule-presets.ts` (preset table and exact-match helper)

Keep cron preview request handling and preset mapping out of presentation.
Reuse existing shell/store primitives; do not add a parallel nav framework.

Smallest acceptable version: one list, one reusable create/edit dialog, per-row
menu and switch, confirmation, inline feedback, authoritative refetch. No
search, filters, history, session links, drag ordering, or cron builder.

## Checklist (critic verifies)

- Module appears between Projects and Agents; main page and sidebar behave at
  narrow widths.
- Create/edit, preset/raw sync, preview race, null/rejected preview,
  missing-agent cases.
- Paused/manual run, running guard, duplicate clicks, push refetch, stale
  responses.
- Failure text, relative/absolute local times, empty/loading/error, long
  strings, scrolling, both themes.
- Keyboard menus, switches, dialog focus/Escape, live validation, delete
  confirmation and focus restoration.
- Repository gates pass, then `ui-critic` reviews against this spec.
