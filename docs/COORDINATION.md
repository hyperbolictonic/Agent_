# Coordination between sessions

Two sessions can work in one folder. On 2026-12-06 that produced a false red gate
(a full-tree check sampled a tree another session was mid-edit on) and an
uncommitted kit upgrade, which the manifest would have read as adopter edits.
Neither was a code fault; both are coordination faults.

The fix splits on one question: **does the mechanism need to know there are other
sessions?**

- If yes, it belongs to Agent_ — only the app sees every session.
- If no, it belongs to the anti-slop kit — it only needs the repo.

## Anti-slop kit (repo tools, portable, bundleable later)

All of these are single-repo concerns and live in `scripts/anti-slop/` or the
installer:

1. **Make a gate verdict race-tolerant.** The duplicates gate reads the working
   tree, so it can sample a half-saved file and fail honestly-but-uselessly. Either
   read `HEAD` + index instead of the tree, or hash the tree before and after and
   report "tree changed during the run" rather than a verdict.
2. **A staged mode for manual runs.** The hook already checks staged files; expose
   the same path as `run-gates.mjs --staged` so a session can verify exactly what
   it is about to commit while another session works.
3. **The installer should not leave a dirty kit.** After an upgrade, if kit-owned
   paths are modified, say so and name the commit to make. An uncommitted upgrade
   is indistinguishable from adopter edits to the next upgrade's manifest.
4. **Paste-block text:** one commit per upgrade, and a gate run needs a settled
   tree.

Nothing here requires knowing that a second session exists.

## Agent_ (product structure and architecture)

This is the half that cannot be done in the kit, because it depends on seeing
other sessions:

1. **Working set per session.** The files a session has touched. Reuse
   `sessionDiff` (`main/opencode/adapter/diff.ts`) — it already answers "the files
   a session changed between two snapshots". No new store.
2. **Overlap notice.** At a turn boundary, compare this session's working set with
   other live sessions' and surface one line: another session is editing these
   paths. Visibility only — no locking, no enforcement.
3. **Dirty-tree awareness before a commit.** When a session runs gates or commits,
   list any other session holding uncommitted changes. This is the warning that
   would have prevented the false red.
4. **Worktrees for real parallelism.** When two sessions must edit the same area,
   give each its own worktree rather than sharing the folder; the tooling exists.
5. **Bundled installer path.** If the kit ships with Agent_, the upgrade is its own
   operation — apply, verify, commit, then hand back — never something that happens
   inside a chat turn.

Placement: `main/chats` owns session state, so the comparison is a pure function
over two working sets (a small `main/coordination/overlap.ts` if it outgrows one
call site), with a single notice in the renderer. The rule: no new store, no lock,
no daemon — derive from `sessionDiff`.

## Claim protocol (draft v0 — awaiting both sides)

Proposed, not built. React to the shape before either side writes code, so we do
not end up with two protocols.

A claim is `{ owner, paths[], note, expiresAt }`:

- `owner` is a session id or a short handle.
- `paths` are repo-relative files or globs.
- `expiresAt` is required; expired claims are ignored. Default 30 minutes,
  renewed by writing again.
- Stored in `.anti-slop/claims.json` (gitignored), one file, rewritten atomically.
  A `.opencode/claims/` directory of per-owner files is the alternative if write
  races prove real.
- **Advisory only.** No daemon, no lock, no blocking commit. The pre-commit hook
  prints claims touching staged files as a warning; `run-gates --staged` does the
  same.
- Any harness can read the file, which is why the file and a small
  `claim`/`release`/`status` CLI belong to the kit.
- Agent_ generates and refreshes claims automatically from each session's working
  set, so app users never type one.

Open questions for the kit: does a claim file belong in the kit at all, or is it
too close to a lock? One file or a directory? What must the kit never do with a
claim — block a commit, fail a gate?

Open questions for Agent_: is `sessionDiff` cheap enough per turn for the overlap
check, and does the app write claims into the repo file (so other harnesses see
them) or keep them in memory only?

## The seam, for bundling

The kit installs repo-local files (`scripts/anti-slop`, `.opencode/*`, hooks). An
installer can copy and update those without knowing anything about Agent_'s
sessions. The moment a check needs to know "who else is editing", it must move to
Agent_. Keeping that line clean is what makes the bundle possible: the kit stays a
repo tool, and the app supplies the multi-session awareness around it.
