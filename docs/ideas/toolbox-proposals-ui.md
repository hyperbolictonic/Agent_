# Tool proposals — review dialog spec

Status: implemented and live-verified (propose → review → approve creates or
bumps, reject writes nothing). Last updated: 2026-12-06.

Surface: `@surface toolbox.proposals - Review and decide an agent's tool proposal.`

## Placement

An outlined **Proposals** button in the `ToolboxSettings` header, immediately
before **New tool**. Show the pending count when known: `Proposals (3)`,
including `Proposals (0)`; zero does not disable it. While the first count is
loading, show `Proposals` without a count. On count failure, keep the button
enabled without a count; the dialog shows the error and a retry.

Refresh the count when the section mounts, when the dialog opens, and after a
decision.

## Dialog geometry

Compose the primitives in `src/renderer/src/components/ui/dialog.tsx` directly;
`CreateDialog` is a submit form and does not fit a two-decision review surface.

- `DialogContent`: `flex max-h-[calc(100vh-2rem)] flex-col overflow-hidden p-0 sm:max-w-5xl`
  with `h-[min(88vh,56rem)]`. At the app's real window height the body is only
  ~385px at 80vh, which left the code below the fold; the extra height is for
  the code, not the metadata.
- Header and footer do not scroll: `px-4 pt-4 pb-2 pe-10`, footer
  `border-t bg-muted px-4 py-3`.
- Body: `@container flex min-h-0 flex-1`. At 860px container width or more, a
  320px list with `border-r border-border/60` and a `min-w-0 flex-1` detail; each
  pane scrolls independently (`px-3 py-3` / `px-6 py-6`).
- Below 860px, one pane at a time with **Back to proposals**. Wide screens
  auto-select the first pending proposal; narrow screens start on the list.
- Code scrolls horizontally and vertically inside the independently scrolling
  detail. Use `ToolboxCode` (`toolbox-code.tsx`), which maps Node to
  `javascript` and shell to `bash` and already caps at `max-h-80`. Never
  truncate or collapse the code.

## List rows

Pending only, oldest first with id as the tie-breaker. Use the selectable
`<ul>/<li>/<button>` pattern and row classes from `toolbox-list.tsx`:

- `rounded-lg border px-3 py-2`, `hover:bg-muted`.
- Selected `border-border bg-muted`; unselected `border-transparent`.
- Focus `focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50`.

Each row shows: name plus a textual **New tool** / **New version** chip; id in
monospace; category and tags; verdict and closest candidate when present; relative
age and code size (bytes, or one-decimal KiB at 1024+). Use `relativeTime`,
`useNow`, and `categoryLabel`. Reason and session id belong in detail.

## Detail

`flex flex-col gap-5`; sections use `border-t border-border/60 pt-4` and
`FieldLabel`.

1. **Destination:** one compact bordered callout under the heading: the
   destination line (**Create new tool** / **Save new version**) and the
   description; for a version, one line with base and current version. The
   heading already carries the name, kind and id, so the callout does not repeat
   them. Keeping it under ~70px is deliberate: the code is the review material
   and must be visible on open.
2. **Code:** `ToolboxCode`, labelled **Proposed code**. Directly after the
   destination, because it is the material being approved and its visibility must
   not depend on how long the reason is. Never truncated or collapsed.
3. **Agent's reason:** full text, `break-words`; **Not provided** when null.
4. **Manifest:** id, category, all tags, runtime, entry, output, proposed time,
   using the `dl` grid from `toolbox-detail.tsx`.
5. **Inputs:** mirror `toolbox-detail.tsx`, including **Required**, enums,
   descriptions and **No inputs defined.**
6. **Discovery:** verdict words, stored score (not a percentage), candidate id.
   For `reuse`/`ambiguous` on a new tool, say approval creates it using the
   recorded override.
7. **Calling session:** full id or **Not provided**.

For a version proposal, load `getTool(toolID)` alongside the detail. If the
current version differs from `baseVersion`, show above the code:

> Based on v{base}; the tool is now v{current}. Approving saves the proposed
> code as the next version.

Do not claim to know what changed, and do not block approval for staleness. If
the current tool cannot be read or is missing, show **Current tool version could
not be verified. Retry before approving.** and disable approval; rejection stays
available. Refresh the current version when confirmation opens. While that
recheck is in flight or failed, the confirmation's approve control is disabled
and explains why (Cancel and Reject stay usable); the decision also refuses to
call the API unverified. The API remains authoritative.

## Decisions

Use default-height `Button`s; outline **Reject**, primary **Approve**.

- **Approve:** footer **Approve and create tool** / **Approve and save version**,
  opening `ConfirmDialog` with the name, id, destination and stale warning when
  applicable. Mention the recorded override for reuse/ambiguous new tools.
- **Reject:** footer **Reject proposal**, same primitive with a destructive
  confirm. Explain that no tool or version is created. Rejected proposals are
  retained by the backend but not shown in this pending-only dialog.
- **Pending:** disable both confirmation controls, prevent dismissal and
  duplicate submission, show **Approving…** / **Rejecting…**, keep the code
  mounted.
- **Success:** remove the row, refresh the count and the Toolbox workspace,
  select the next row at the same index (else the previous), move focus there on
  wide screens or return to the list on narrow. If none remain, close and focus
  the Proposals button. Announce through a persistent polite live region.
- **Failure:** keep the confirmation and proposal open, show a specific
  `role="alert"` error, retain the pending row, allow retry. A null or
  already-decided result is not success without verifying status; refresh and use
  the missing state if it is no longer pending.

## States

| State | Behaviour |
| --- | --- |
| Initial list loading | `role="status"` **Loading proposals…**; decisions disabled. |
| Empty | **No pending proposals.** Dialog stays open; close works. |
| List error | **Could not load proposals.** plus `toolbox.retry`; no stale data as current. |
| Detail loading | **Loading proposal…**; decisions disabled. |
| Detail error | **Could not load this proposal.** plus Retry; decisions disabled. |
| Missing / no longer pending | **This proposal is no longer pending. It may have been decided elsewhere.** plus **Refresh proposals**; decisions disabled. Do not assert it was approved. |
| Approve/reject error | Distinct titles, error retained, selection and code intact. |
| Long content | Wrap prose; break ids/paths; independent scrolling. |

## Accessibility

- `DialogTitle`/`DialogDescription`; existing focus trap and Escape except while
  a decision is pending.
- Initial focus on the first row, else the title/status. Narrow selection moves
  focus to the detail heading; Back returns to the row.
- Labelled `<ul>` of native buttons with `aria-pressed`; Tab/Enter/Space.
- Code region labelled **Proposed code**; `ToolboxCode` supplies a focusable
  scrolling `<pre>`.
- State and verdict in text/semantics, not colour. Errors `role="alert"`, loading
  `role="status"`, outcomes polite live region.
- Cancel returns focus to the action; closing after the final decision focuses
  the Proposals button.

## Files

- `toolbox-settings.tsx`: entry button, count, focus-return ref, mount the dialog.
- `toolbox-proposals-dialog.tsx`: composition, footer, confirmation wiring; owns
  `@surface toolbox.proposals - Review and decide an agent's tool proposal.`
- `toolbox-proposals-list.tsx`: list, rows, list states.
- `toolbox-proposal-detail.tsx`: destination, code, reason, discovery, metadata.
- `use-toolbox-proposals.ts`: pending list/detail/current-version reads,
  decisions, refresh, race-safe selection.
- `toolbox-code.tsx`: only extend the label if needed.
- `app.config.json`: the labels below (the repo's `label()` source).

Keep files near 300 lines and functions under 80. Coordinate the approval refresh
with `ToolboxWorkspace` (a refresh token or keyed remount), not a full page reload.

## Labels

Reuse `toolbox.id`, `toolbox.inputs`, `toolbox.noInputs`, `toolbox.required`,
`toolbox.runtime`, `toolbox.entry`, `toolbox.output`, `toolbox.category`,
`toolbox.retry`, `toolbox.none`, `common.cancel`.

| Key | English |
| --- | --- |
| `toolbox.settings.proposals` | Proposals |
| `toolbox.proposals.count` | Proposals ({count}) |
| `toolbox.proposals.title` | Tool proposals |
| `toolbox.proposals.description` | Review an agent's proposed tool and code before deciding. |
| `toolbox.proposals.list` | Pending proposals |
| `toolbox.proposals.back` | Back to proposals |
| `toolbox.proposals.loading` | Loading proposals… |
| `toolbox.proposals.empty` | No pending proposals. |
| `toolbox.proposals.listError` | Could not load proposals. |
| `toolbox.proposals.detailLoading` | Loading proposal… |
| `toolbox.proposals.detailError` | Could not load this proposal. |
| `toolbox.proposals.missing` | This proposal is no longer pending. It may have been decided elsewhere. |
| `toolbox.proposals.refresh` | Refresh proposals |
| `toolbox.proposals.new` | New tool |
| `toolbox.proposals.version` | New version |
| `toolbox.proposals.createDestination` | Create new tool |
| `toolbox.proposals.versionDestination` | Save new version |
| `toolbox.proposals.baseVersion` | Based on version |
| `toolbox.proposals.currentVersion` | Current version |
| `toolbox.proposals.stale` | Based on v{base}; the tool is now v{current}. Approving saves the proposed code as the next version. |
| `toolbox.proposals.versionUnverified` | Current tool version could not be verified. Retry before approving. |
| `toolbox.proposals.reason` | Agent's reason |
| `toolbox.proposals.notProvided` | Not provided |
| `toolbox.proposals.notAvailable` | Not available |
| `toolbox.proposals.code` | Proposed code |
| `toolbox.proposals.discovery` | Discovery check |
| `toolbox.proposals.verdict` | Verdict |
| `toolbox.proposals.verdictReuse` | Reuse |
| `toolbox.proposals.verdictAmbiguous` | Ambiguous |
| `toolbox.proposals.verdictNew` | New |
| `toolbox.proposals.candidate` | Closest candidate |
| `toolbox.proposals.score` | Score |
| `toolbox.proposals.override` | Approval creates this tool using the recorded override. |
| `toolbox.proposals.session` | Calling session |
| `toolbox.proposals.created` | Proposed |
| `toolbox.proposals.codeSize` | Code size |
| `toolbox.proposals.approveCreate` | Approve and create tool |
| `toolbox.proposals.approveVersion` | Approve and save version |
| `toolbox.proposals.approveCreateDescription` | Create {name} ({id}) with the proposed code? |
| `toolbox.proposals.approveVersionDescription` | Save the proposed code as a new version of {name} ({id})? |
| `toolbox.proposals.approveOverrideDescription` | The recorded override will be used. |
| `toolbox.proposals.reject` | Reject proposal |
| `toolbox.proposals.rejectDescription` | Reject the proposal for {name} ({id})? No tool or version will be created. |
| `toolbox.proposals.approving` | Approving… |
| `toolbox.proposals.rejecting` | Rejecting… |
| `toolbox.proposals.approveError` | Could not approve proposal. |
| `toolbox.proposals.rejectError` | Could not reject proposal. |
| `toolbox.proposals.approved` | Proposal approved. |
| `toolbox.proposals.rejected` | Proposal rejected. |

## Not in this version

Proposal editing, code diff, execution from the dialog, search/filtering,
proposal history, candidate navigation, new primitives, assets or dependencies.
