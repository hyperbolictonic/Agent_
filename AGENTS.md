## Before creating anything

State the job in user terms — not the component name — and run:
`node scripts/anti-slop/find-reuse.mjs "<job>"`

- reuse / ambiguous → read the candidate; extend it or say why it is not the same job.
- new → name the capability and why nothing covers it.
- New dialog/view/pane/sheet also needs `@surface <capability> - <summary>`.

After the gates: `node scripts/anti-slop/reuse-scope.mjs --base <base>`.

## Gates

Run `pnpm run gates` **once per change set, immediately before committing** — not
after each edit. It refreshes the component index and runs every blocking gate in
a single shell call, so six checks cost one turn instead of six. A check costs a
full context send; its output being small does not make it cheap.

Do not re-run a gate when nothing has changed since the last run. The result is
identical and the conversation is sent again for it. The pre-commit hook already
runs modularity, docs, surfaces, imports, reuse-scope and duplicates on staged
files, so a manual run exists only to catch problems before you write the commit.

## UI work

Design, build and review UI through one pipeline: `ui-designer` writes the spec,
`ui-builder` implements it, `ui-critic` reviews it against the spec. Run
`/design-ui <scope>` or follow those steps manually. The full pipeline is for a
new surface or layout; copy, spacing and single-component tweaks take the light
path — straight to `ui-builder`, no spec, no critic pass. When the work uses Codex
models, report the remaining windows with `node scripts/codex-usage.mjs`.

`ui-builder` owns the `.tsx`/`.css` edits. This session hands it the spec and the
file list and reviews the diff; it does not edit UI files itself (see _Where work
runs_). The stages, the tiering and the review limit live in
`.opencode/commands/design-ui.md` — it is ours, not the kit's, so that file is the
source of truth for the pipeline.

Screenshots are reviewed by subagents, not by `build`. Do not `read` a `.png`,
`.jpg` or `.pdf` in the main session: hand the path to `ui-critic` (or `explore`)
and ask for findings as text. A screenshot re-read from a fixed path in
`%LOCALAPPDATA%\Temp\opencode` is the same bytes paid for again — name captures by
iteration instead of overwriting one file.

## Where work runs

The rule is in the global `AGENTS.md`; the numbers behind it are here, measured on
the week of 2026-11-30:

- 1,294 of 1,460 UI file edits ran in this session at $0.0134 each, versus $0.0044
  each inside `ui-builder`.
- 1,084 gate runs were manual turns at ~$0.013 each, versus ~$0 in the pre-commit
  hook.
- Of those gate runs, 58% ran with nothing changed since the previous check.

So: hand mechanical work to `ui-builder`, `general`, `tester` or `explore`, and
review the diff here.

### Concurrency is the multiplier

Measured 2026-12-04: a 105-minute burst cost $10.25 across 7 sessions, because
three long chats (`Agent_`, `H-Gateway`, the anti-slop chat) were running at the
same time — 91% of it in those three. The scheduled-session feature being built
in that window cost $0.91. Cost scales with how many long chats are live at once:
one chat at 400k costs a third of three chats at 400k, so finish or park a chat
before opening another, and do not run two long chats on the same job.

### Scheduled sessions

They run unattended, so they spend without anyone watching. Keep them bounded:
the default `sessionRotationDays: 0` starts fresh every run (flat cost); `null`
keeps one session and grows across runs. Retention keeps the recent transcripts,
and the schedule estimates per-run/per-month cost before it is saved. Use a cheap
model unless the job needs better.

Numbers, the delegation threshold and the scheduler cost policy are in
`docs/COST.md`.

## Agent roles

A reviewer returns a verdict, not a change: `plan-reviewer`, `code-reviewer`,
`secure-triage` and `reuse-guru` deny edits and shell. This session keeps edit
rights — forcing every edit through a subagent costs more than it saves on
one-file changes, and one-file changes are most changes.
