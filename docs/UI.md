# UI contract

Status: enforced by the repo-owned `ui-contract` gate (registered in
`anti-slop.config.json` under `gates.extra`), plus the `ui-guidelines` rules and
the `ui-critic` pass. Last updated: 2026-12-06.

## Why this exists

In December 2026 the app had 17 modal surfaces built on one primitive but three
chrome styles: the shared shells, hand-rolled copies of them, and one list dialog
still using the confirm-sized default shell. Anti-slop could see capability
owners (`@surface`) and micro-rules, but nothing checked *which chrome a modal
uses*. This contract is the missing declaration: the gate checks it
deterministically, the critic checks the taste.

## Foundations

- Tokens only; no raw colours, shadows or radii. Both themes.
- Every user-facing string goes through `label()`; no JSX copy.
- One scroll region per surface. Headers and footers stay fixed.
- Focus is trapped while open, Escape closes, focus returns to the opener.
- A pending action blocks dismissal and duplicate submission.
- Status is text and semantics, never colour alone.

## Modal roles

Every modal is one of five roles. Declare it with `@chrome` (see below).

| Role | Shell | Width | Body | Use for |
| --- | --- | --- | --- | --- |
| `confirm` | `ConfirmDialog` | default (`sm`) | Short description, optional `children` for choices | Yes/no, destructive, discard |
| `form` | `CreateDialog` | default, `sm:max-w-lg`, or `sm:max-w-3xl` for code | One scrolling field body; Enter submits | Create or edit a record |
| `detail` | Raw `DialogContent` + the shell contract | `sm:max-w-2xl` when it lists or wraps; default only for a few lines | One scrolling body | Read-only record or list |
| `review` | Raw, two panes | `sm:max-w-5xl` | List beside detail, each pane scrolls independently | Deliberate review with full content |
| `custom` | Raw | Any, justified | Must state why in the tag | Avatar picker, multi-agent start, three-way close |

### Shell contract for `detail`, `review`, `custom`

```
DialogContent  flex max-h-[calc(100vh-2rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-*
header         shrink-0 px-4 pt-4 pb-2 pe-10
body           min-h-0 flex-1 overflow-y-auto px-4 py-3
footer         mx-0 mb-0 shrink-0 rounded-none border-t bg-muted px-4 py-3
```

The body owns the only scrollbar. A dialog whose content scrolls as a whole while
its footer overlays the scrollbar is the bug this contract exists to prevent.

## Chrome declaration

`@chrome <role> - <summary>` goes on the exported component's JSDoc, beside
`@surface`. `custom` must carry the reason after ` - `.

The `ui-contract` gate enforces:

1. Every modal component declares exactly one `@chrome`.
2. The role is one of the five.
3. `form` imports `CreateDialog`; `confirm` imports `ConfirmDialog`.
4. `detail`, `review` and `custom` render the primitive directly.
5. A component using a shell wrapper does not also render `DialogContent`.
6. `custom` has a summary.
7. Untagged modal components fail with their file and export line.
8. The form shell keeps a fixed `DialogHeader`, a fixed `DialogFooter` and one
   scrolling `overflow-y-auto` body.
9. A modal does not nest a bordered, rounded surface inside another one; code
   and output blocks are exempt, and dividers carry grouping.

The `class-families` gate complements the kit's exact class-literal counter:
it drops opacity suffixes (`border-border/60` becomes `border-border`), sorts the
tokens, and ratchets repeated families in `scripts/checks/class-families.baseline.json`.
The `check:jsx-skeletons` script is an advisory 8-tag window across files; it
reports shared page/dialog skeletons without blocking, because that arm is
false-positive-prone until a second repo tunes it.

## Row patterns

- **Selectable row** — native button, `aria-pressed`, `rounded-lg border px-3
  py-2`; selected `border-border bg-muted`, unselected `border-transparent`; the
  focus ring is `focus-visible:border-ring focus-visible:ring-3
  focus-visible:ring-ring/50`.
- **Read row** — divider-separated: `border-b border-border/60 py-3` with
  `last:border-b-0`. No permanent card outline for a list.
- **Code or output** — labelled and focusable `<pre>`, its own scroll, `rounded-md
  border border-border/60 bg-muted/30 p-2 font-mono text-xs
  whitespace-pre-wrap break-words`.
- Do not nest a bordered block inside a bordered block except the code/output
  block; let dividers carry grouping.

## Copy

- `label()` only; add keys to `app.config.json`, never inline English.
- Titles sentence case; buttons verb-first (“Approve and save version”, not
  “Version approval”).
- Ellipsis is the character `…`, not three dots.
- Errors use `role="alert"`; loading uses `role="status"`; outcomes use a polite
  live region that outlives the dialog.

## States

| State | Behaviour |
| --- | --- |
| Loading | `role="status"`, actions disabled |
| Empty | Named state, dialog stays usable |
| Error | `role="alert"`, Retry where the failure can be retried |
| Pending | Both actions disabled, dismissal blocked, label changes to the verb in progress |
| Missing / decided elsewhere | Say so, offer refresh, never claim success |

## Inventory

| Surface | File | Role |
| --- | --- | --- |
| `agent.avatar` | `agents/agent-avatar-dialog.tsx` | `custom` — icon/role/background picker |
| `agent.create` | `shell/create-agent-dialog.tsx` | `form` |
| `conversation.start` | `shell/new-session-dialog.tsx` | `custom` — one-or-many agent picker |
| `dialog.schedule` | `schedules/schedule-dialog.tsx` | `form` |
| `module.details` | `settings/module-dialog.tsx` | `detail` |
| `project.create` | `settings/project-create-dialog.tsx` | `form` |
| `project.delete` | `projects/project-delete-dialog.tsx` | `confirm` |
| `role.create` | `settings/role-create-dialog.tsx` | `form` |
| `schedule.log` | `schedules/schedule-log-dialog.tsx` | `detail` |
| `session.delete` | `shell/session-delete-dialog.tsx` | `confirm` |
| `session.move` | `shell/session-move-dialog.tsx` | `form` |
| `session.rename` | `shell/session-rename-dialog.tsx` | `form` |
| `team.create` | `teams/team-create-dialog.tsx` | `form` |
| `toolbox.archive` | `toolbox/toolbox-archive-dialog.tsx` | `confirm` |
| `toolbox.edit` | `toolbox/toolbox-dialog.tsx` | `form` |
| `toolbox.proposals` | `toolbox/toolbox-proposals-dialog.tsx` | `review` |
| Terminal group close | `tools/terminal-group-close-dialog.tsx` | `custom` — three-way close choice |

Exempt: `components/ui/**` (vendored primitives), `common/create-dialog.tsx` and
`settings/confirm-dialog.tsx` (the shells), the command palette and the mobile
sidebar sheet.

## Follow-ups

- The generic `@chrome` mechanism is upstream in `opencode-anti-slop` 0.7.9;
  this repo keeps its stricter vocabulary and gate because it also enforces the
  five-role shell mapping, exactly one tag and the wrapper-only exemption.
- The JSX-skeleton arm, opacity-normalised class families and
  `ui.dialog-shell` / `ui.nested-surface` remain repo-owned: upstream deliberately
  defers them until a second repo tunes the false-positive rate.
- If terminal group close gains a fourth action, extend `ConfirmDialog` with a
  secondary action rather than growing the custom role.
- Do not grow `anti-slop.baseline.json`; the `baseline-growth` gate now fails it.
- Re-baseline `scripts/checks/class-families.baseline.json` only after a cleanup,
  never to absorb a new family.
