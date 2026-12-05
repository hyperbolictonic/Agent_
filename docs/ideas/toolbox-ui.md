# Toolbox view — UI spec

Status: implemented; phase 2 discovery added, placement moved into Settings. Last
updated: 2026-12-05.

Surface: `@surface view.toolbox - Browse, inspect, create, run, and archive local tools.`

## Placement

The Toolbox is a **Settings section** by default. The far-left view is an optional
shortcut, controlled by a persisted `toolboxShortcut` preference (default off) and
toggled from the Toolbox section header. The module stays core/enabled; only the
view is conditional.

- Settings rail: a top-level **Toolbox** item after General.
- The section renders the same workspace as the shortcut view, under a compact
  section header (no second page header, no `max-w-4xl` wrapper).
- The shortcut view keeps the page header and remains the same split workspace.
- Turning the shortcut off while the Toolbox view is active returns the app to
  Sessions.

## Layout

Use a **list with a right-hand detail pane**, not a detail dialog. Inspecting code
and running a tool are repeatable, side-by-side jobs: another tool can be selected
without closing a modal, and two runs can be compared while the tool stays
visible. Dialogs are reserved for the explicit create, edit and archive decisions.

Follow the page shell in
`src/renderer/src/components/schedules/schedules-manager.tsx`:

- `PageColumn` fills the main area. A fixed `h-12 border-b border-border/60 px-6`
  header holds `SidebarTrigger`, the **Toolbox** h1 and description, and
  **New tool**.
- Below it, a `min-h-0 flex-1` split. At 960px or more, the list is
  `w-[360px] shrink-0` with `border-r border-border/60`; detail takes the rest.
  Each pane scrolls independently.
- Below 860px of **container** width, show one pane at a time: list first;
  selecting a row shows detail with **Back to tools**. Use container queries, not
  viewport breakpoints, because the Settings section is ~208px narrower than the
  full-page view.
- `px-6 py-6`, `gap-3`, existing `Row`/`Stack` rhythm. No nested cards; detail
  sections separate with spacing or `border-t border-border/60`.
- Nothing starts selected. Detail says **Select a tool to inspect or run it.**
  Do not auto-select the first row.

Hierarchy: (1) tool name and selected row, (2) code and run action, (3) manifest
metadata and run output. Manifest facts come before code but stay compact so code
and Run are easy to find.

Register `toolbox`, order `25`, `WrenchIcon` in
`src/renderer/src/plugins/builtin.ts`, with page dispatch in
`src/renderer/src/App.tsx`, matching Schedules. The sidebar contribution is a
compact **New tool** action following `schedules-view.tsx`; its create-open state
must be shared with the page header.

## List and taxonomy

A **flat list** ordered by `updatedAt` descending, with the category visible in
every row. Grouping would add scanning cost when a search spans categories.

Above the list:

1. `SearchField`: case-insensitive substring over name, description, category id,
   category label and each tag. Empty query matches all. This is the whole
   phase-1 tag filter: no facet list.
2. `EnumSelect`: **All categories** plus `SEED_CATEGORIES` from
   `src/shared/tool-categories.ts`; exact id match. AND with search.
3. `ToggleSwitch`: **Show archived**, off initially. Request `listTools(true)`
   when on. Search and category apply to both.

Rows are full-width selectable buttons in a semantic list, using the compact
visual language of `ScheduleRow`, not cards:

- First line: name, plus an outline **Archived** badge when archived.
- Second: one-line description.
- Third: category label, tags comma-separated, runtime, `v{version}`, localized
  updated date/time.
- `truncate`/`min-w-0`; keep full accessible text and show full values in detail.
  Metadata may wrap to a second line, but tags must not make rows unbounded.
- Selected: `bg-muted` plus a visible border or inset indicator using
  `border-border`; hover `hover:bg-muted`; focus
  `focus-visible:ring-3 focus-visible:ring-ring/50`. Expose selection with
  `aria-pressed`, not colour alone.

## Detail

Heading is the full name, then description, category and all tags. **Edit** and
**Archive**/**Restore** sit beside the heading and wrap when needed.

A compact definition list for id, runtime, entry, output, scope, version, full
hash, created/updated dates, dependencies, secrets and archived date. Empty
dependencies, secrets or tags read **None**. Show dependency and secret _names
only_; never request or display secret values.

**Inputs** is a list: property name, type, optional description, enum values;
required properties are labelled **Required**. With no properties, **No inputs
defined.** Long values wrap.

Code is **read-only in detail**; changes only through Edit. Use `CodeBlock` and
`CodeBlockContent` from `src/renderer/src/components/ui/code-block.tsx` with
`useHighlightedCode` from `src/renderer/src/hooks/use-highlighted-code.ts`:
`javascript` for Node, `bash` for shell. The hook falls back to plain text. Keep
code expanded, `max-h-80 overflow-auto`, horizontal scroll, keyboard-focusable.
Preserve the full code. Editing uses a plain monospace `Textarea`.

## Run

After the code section:

- **Input JSON** textarea initialised to `{}`. Validate locally as JSON whose root
  is an object; show the inline error and disable Run otherwise. Pass the parsed
  object as `input`. Do not invent `cwd` or timeout controls.
- **Run tool** is explicit. While pending show **Running…**, disable Run and the
  input, and block concurrent runs for that tool.
- Keep the latest two results in memory, newest first, as **Latest run** and
  **Previous run**. Each shows status, version, hash, start time, exit code,
  duration, truncation, stdout and stderr. This is in-view comparison, not
  history; clear on selecting another tool.
- Status: `timedOut` → **Timed out**; else `ok` → **Succeeded**, else **Failed**.
  Null exit code reads **Unavailable**. Show **Output truncated** only when true.
- stdout and stderr are separate labelled, focusable, bounded `CodeBlockContent`
  blocks preserving whitespace; empty reads **No standard output.** /
  **No standard error.**
- A rejected `runTool` reads **Could not run tool.** plus the safe error message.
  Do not infer a spawn failure from an exit code. Keep the last completed result.

Archived tools stay inspectable, but **Edit** and **Run tool** are disabled with
**Restore this tool to edit or run it.** Restore stays available.

## Create and edit

One shared create/edit form in `CreateDialog`
(`src/renderer/src/components/common/create-dialog.tsx`), `sm:max-w-3xl`, its
scrollable body and fixed footer. The description plus a visible warning above
the fields must say:

> **Tools run arbitrary code. Review the code before creating or saving this
> tool.**

Buttons are **Create tool** and **Save new version**; no autosave. In edit mode
show **Saving creates version {version}.** with current + 1; after save use the
authoritative returned version. ID is read-only in edit.

Field order:

1. **Identity:** Name, ID, Description. Name, ID and Description are required
   (the main process refuses a tool without a description, and discovery ranks
   on it). On create, derive
   ID from Name (lowercase, non-alphanumeric runs to `-`, trim edge hyphens)
   until the user edits ID manually. Validate against the API's actual
   constraints; show its rejection inline.
2. **Taxonomy:** Category (`EnumSelect`, required, initially unselected); Tags
   (`Input`, comma-separated, optional). Trim, lowercase, kebab-case, drop
   empties and duplicates; show the normalisation hint.
3. **Runtime:** Runtime (`node`/`shell`, default node); Entry (required, blank;
   do not guess a filename).
4. **Code:** required monospace `Textarea`, 12 lines, bounded scroll. No starter
   code.
5. **Advanced:** Inputs JSON, optional, default
   `{"type":"object","required":[],"properties":{}}`; Output selector Text/JSON.
   Validate JSON and the object shape locally, then defer to the API. Preserve
   loaded values when editing.

Use `LabeledField`, `FieldLabel`, `HintText`, `Input`, `Textarea`, `EnumSelect`.
Associate labels; give `EnumSelect` its `ariaLabel`. Mark invalid fields with
`aria-invalid` and associated errors. Keep draft values on failure, show the
returned error, and do not close while pending.

Use the actual `UpdateToolInput` contract; preserve fields the form does not
edit, and do not assume the ID can change. Surface a limitation rather than
silently dropping data.

## Archive and restore

`ConfirmDialog` from `src/renderer/src/components/settings/confirm-dialog.tsx`,
launched from the detail header.

- Archive: title **Archive tool?**, description **Archive “{name}”? It will be
  hidden by default and cannot be edited or run until restored.**, confirm
  **Archive tool**, destructive.
- Restore: title **Restore tool?**, description **Restore “{name}”? It will be
  available to edit and run again.**, confirm **Restore tool**.

Refetch summaries and detail after success. If archiving while archived items are
hidden, clear selection and focus the nearest row, or **New tool** if none. If it
stays visible, keep selection and focus Restore. After restore, focus Edit. Keep
the dialog open on failure with its error; disable actions while pending. No
delete.

## States

| State                   | Presentation                                                                                                                                                          |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Initial loading         | **Loading tools…** in the list; no empty-state flash.                                                                                                                 |
| List load error         | **Could not load tools.** plus **Retry**; keep previously loaded data if a refresh fails.                                                                             |
| Empty toolbox           | **No tools yet.** / **Create a tool to inspect and run it here.** / **New tool**. Only after a successful unfiltered load confirms nothing exists, archived included. |
| No matches              | **No matching tools.** / **Try another search or category.** Not the empty state.                                                                                     |
| No selection            | **Select a tool to inspect or run it.**                                                                                                                               |
| Detail loading          | **Loading tool…**; never show stale detail under another name.                                                                                                        |
| Missing tool            | **This tool is no longer available.** plus **Refresh tools**; clear stale actions and results.                                                                        |
| Unreadable manifest     | **Could not read this tool. Its manifest may be invalid.** plus safe error and **Retry**. Keep the summary; disable edit, run, archive, restore until detail loads.   |
| Create/edit failure     | **Could not save tool.** plus safe error; keep the form, focus the error.                                                                                             |
| Archive/restore failure | **Could not update tool.** plus safe error in the dialog.                                                                                                             |
| Long content            | Text wraps; code and streams scroll without clipping; form and panes scroll independently.                                                                            |

## Accessibility

One page h1; list and detail are sections with h2; section headings are h3. The
list is a semantic list of buttons. Tab order: filters → rows → detail actions →
code → JSON input → Run → results. Enter/Space selects a row. On narrow layouts,
selecting moves focus to the detail heading; **Back to tools** returns focus to
the row. After create, refresh, select the tool, focus its heading. Cancelling a
dialog returns focus to its trigger.

Run status sits in `aria-live="polite"`; failure uses `role="alert"` without
auto-reading large output. Code and streams use labelled `<pre><code>`. No
colour-only status and no new palette: `text-foreground`, `text-muted-foreground`,
`text-destructive`, `bg-background`, `bg-muted`, `border-border` and existing
focus tokens.

Control sizes follow the primitives: `Button` default `h-8`, `size="sm"` `h-7`;
`Input` `h-8 rounded-lg`; `Textarea` `min-h-16 rounded-lg`; `EnumSelect` defaults
to `sm`; switch `h-5 w-9`. Preserve hover, disabled and focus styles in both
themes.

## Files

New files under `src/renderer/src/components/toolbox/`:

| File                         | Responsibility                                                         |
| ---------------------------- | ---------------------------------------------------------------------- |
| `toolbox-view.tsx`           | Sidebar contribution and New tool entry; owns the surface tag.         |
| `toolbox-manager.tsx`        | Page shell, selection, pane composition, responsive navigation, focus. |
| `toolbox-list.tsx`           | Filters, list states, selectable rows.                                 |
| `toolbox-detail.tsx`         | Detail loading/error states, manifest facts, inputs.                   |
| `toolbox-code.tsx`           | Read-only highlighted code composition.                                |
| `toolbox-run.tsx`            | JSON validation, run action, two in-memory results.                    |
| `toolbox-dialog.tsx`         | Create/edit orchestration and submit states.                           |
| `toolbox-form-fields.tsx`    | Grouped fields and help text.                                          |
| `toolbox-form.ts`            | Draft initialisation, normalisation, local validation.                 |
| `toolbox-archive-dialog.tsx` | Archive/restore confirmation and pending/error.                        |
| `use-toolbox.ts`             | API loading/mutation coordination; ignore stale responses.             |
| `index.ts`                   | Public exports.                                                        |

Keep files near 300 lines and functions under 80. Modify `builtin.ts`, `App.tsx`,
`app.config.json` and the existing shared UI state integration as needed.

## Labels

Add to `app.config.json`; all Toolbox copy goes through `label(...)`. Reuse
`common.cancel`.

| Key                             | English                                                                                    |
| ------------------------------- | ------------------------------------------------------------------------------------------ |
| `module.toolbox.name`           | Toolbox                                                                                    |
| `module.toolbox.summary`        | Browse and run local tools.                                                                |
| `module.toolbox.detail`         | Manage versioned scripts available to agents.                                              |
| `toolbox.title`                 | Toolbox                                                                                    |
| `toolbox.description`           | Manage local tools for agents.                                                             |
| `toolbox.new`                   | New tool                                                                                   |
| `toolbox.back`                  | Back to tools                                                                              |
| `toolbox.search`                | Search tools                                                                               |
| `toolbox.searchClear`           | Clear tool search                                                                          |
| `toolbox.categoryFilter`        | Filter by category                                                                         |
| `toolbox.allCategories`         | All categories                                                                             |
| `toolbox.showArchived`          | Show archived                                                                              |
| `toolbox.archived`              | Archived                                                                                   |
| `toolbox.loading`               | Loading tools…                                                                             |
| `toolbox.loadError`             | Could not load tools.                                                                      |
| `toolbox.retry`                 | Retry                                                                                      |
| `toolbox.refresh`               | Refresh tools                                                                              |
| `toolbox.empty.title`           | No tools yet.                                                                              |
| `toolbox.empty.description`     | Create a tool to inspect and run it here.                                                  |
| `toolbox.noMatches.title`       | No matching tools.                                                                         |
| `toolbox.noMatches.description` | Try another search or category.                                                            |
| `toolbox.select`                | Select a tool to inspect or run it.                                                        |
| `toolbox.detailLoading`         | Loading tool…                                                                              |
| `toolbox.missing`               | This tool is no longer available.                                                          |
| `toolbox.unreadable`            | Could not read this tool. Its manifest may be invalid.                                     |
| `toolbox.edit`                  | Edit                                                                                       |
| `toolbox.archive`               | Archive                                                                                    |
| `toolbox.restore`               | Restore                                                                                    |
| `toolbox.archivedHint`          | Restore this tool to edit or run it.                                                       |
| `toolbox.identity`              | Identity                                                                                   |
| `toolbox.name`                  | Name                                                                                       |
| `toolbox.id`                    | ID                                                                                         |
| `toolbox.descriptionField`      | Description                                                                                |
| `toolbox.taxonomy`              | Taxonomy                                                                                   |
| `toolbox.category`              | Category                                                                                   |
| `toolbox.tags`                  | Tags                                                                                       |
| `toolbox.tagsHint`              | Separate tags with commas. Tags are saved in lowercase kebab-case.                         |
| `toolbox.runtime`               | Runtime                                                                                    |
| `toolbox.runtimeNode`           | Node                                                                                       |
| `toolbox.runtimeShell`          | Shell                                                                                      |
| `toolbox.entry`                 | Entry                                                                                      |
| `toolbox.code`                  | Code                                                                                       |
| `toolbox.advanced`              | Advanced                                                                                   |
| `toolbox.inputsJson`            | Inputs JSON                                                                                |
| `toolbox.output`                | Output                                                                                     |
| `toolbox.outputText`            | Text                                                                                       |
| `toolbox.outputJson`            | JSON                                                                                       |
| `toolbox.warning`               | Tools run arbitrary code. Review the code before creating or saving this tool.             |
| `toolbox.createTitle`           | Create tool                                                                                |
| `toolbox.editTitle`             | Edit tool                                                                                  |
| `toolbox.createSubmit`          | Create tool                                                                                |
| `toolbox.editSubmit`            | Save new version                                                                           |
| `toolbox.versionBump`           | Saving creates version {version}.                                                          |
| `toolbox.requiredHint`          | Name, ID, description, category, runtime, entry, and code are required.                    |
| `toolbox.invalidId`             | Enter a valid, unique ID.                                                                  |
| `toolbox.invalidInputs`         | Enter a valid inputs object with type, required, and properties.                           |
| `toolbox.saveError`             | Could not save tool.                                                                       |
| `toolbox.inputs`                | Inputs                                                                                     |
| `toolbox.noInputs`              | No inputs defined.                                                                         |
| `toolbox.required`              | Required                                                                                   |
| `toolbox.none`                  | None                                                                                       |
| `toolbox.version`               | Version                                                                                    |
| `toolbox.hash`                  | Hash                                                                                       |
| `toolbox.scope`                 | Scope                                                                                      |
| `toolbox.dependencies`          | Dependencies                                                                               |
| `toolbox.secrets`               | Secrets                                                                                    |
| `toolbox.created`               | Created                                                                                    |
| `toolbox.updated`               | Updated                                                                                    |
| `toolbox.archivedAt`            | Archived at                                                                                |
| `toolbox.runSection`            | Run                                                                                        |
| `toolbox.runInput`              | Input JSON                                                                                 |
| `toolbox.invalidRunInput`       | Enter a valid JSON object.                                                                 |
| `toolbox.run`                   | Run tool                                                                                   |
| `toolbox.running`               | Running…                                                                                   |
| `toolbox.runError`              | Could not run tool.                                                                        |
| `toolbox.latestRun`             | Latest run                                                                                 |
| `toolbox.previousRun`           | Previous run                                                                               |
| `toolbox.succeeded`             | Succeeded                                                                                  |
| `toolbox.failed`                | Failed                                                                                     |
| `toolbox.timedOut`              | Timed out                                                                                  |
| `toolbox.exitCode`              | Exit code                                                                                  |
| `toolbox.duration`              | Duration                                                                                   |
| `toolbox.started`               | Started                                                                                    |
| `toolbox.unavailable`           | Unavailable                                                                                |
| `toolbox.truncated`             | Output truncated                                                                           |
| `toolbox.stdout`                | Standard output                                                                            |
| `toolbox.stderr`                | Standard error                                                                             |
| `toolbox.emptyStdout`           | No standard output.                                                                        |
| `toolbox.emptyStderr`           | No standard error.                                                                         |
| `toolbox.archiveTitle`          | Archive tool?                                                                              |
| `toolbox.archiveDescription`    | Archive “{name}”? It will be hidden by default and cannot be edited or run until restored. |
| `toolbox.archiveConfirm`        | Archive tool                                                                               |
| `toolbox.restoreTitle`          | Restore tool?                                                                              |
| `toolbox.restoreDescription`    | Restore “{name}”? It will be available to edit and run again.                              |
| `toolbox.restoreConfirm`        | Restore tool                                                                               |
| `toolbox.updateError`           | Could not update tool.                                                                     |

## Smallest acceptable version

The split view, local search/category filter, full inspection, explicit
create/edit, JSON run with two in-memory results, and archive/restore. Do not
build deletion, agent proposals, semantic search, scheduling, persistent run
history, a new editor, new assets or new dependencies.
