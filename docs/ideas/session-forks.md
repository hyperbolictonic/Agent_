# Session forks and subthreads

Status: foundation in progress (main-process link store and fork/compact service).

## The problem

Delegation creates a child session (`parentID` set). The child keeps a live channel to
its parent: every time it goes idle the parent receives a `<subagent>` message and
**runs**. Verified in the app on 2026-12-12: a human sending two trivial messages in a
delegated child moved the parent from 27 to 28 and then to 29 turns, each time spending
parent tokens to acknowledge `ok`.

So a delegated child is fine for work the lead supervises, and wrong for a long
conversation a human wants to have with that agent: the parent gets woken on every
turn, pays for it, and fills its transcript with acknowledgements it cannot act on.

## Two kinds of thread

| | Delegated (unchanged) | Fork / subthread |
|---|---|---|
| Created by | lead delegating work | human, deliberately |
| Ownership | parent's | human's |
| Parent involvement | notified on every child completion | reports only when the fork reports |
| Context | fresh briefing | copied history, or its compaction |
| Link | `parentID` (OpenCode owns it) | app-owned `fork → source` record |

Unforked delegated threads keep OpenCode's normal behaviour exactly.

## Mechanisms

- `session.fork` copies a session into a new one with `parentID: null`, the same agent,
  and a `(fork #N)` title. Verified.
- `session.compact` is an **admission**, not a completion: it queues the compaction to
  run at the next step boundary. `experimental.session.wait` blocks until the run
  settles, and a completed compaction leaves nothing in `session.inbox.list`. Measured
  on the live service: admission 6 ms, wait 2.85 s, then a terminal message. `wait`
  returns even when the compaction ends `failed`, so the fork cannot assume success
  from the wait alone — check the compaction message state.
- **Observed side effect (2026-12-13):** compacting a fresh fork also runs one agent
  turn, because the fork carries a notice the model reads. Both test forks gained a
  single assistant message at creation ("carrying on from the checkpoint in this
  fork"). It is coherent, but it is unprompted output and it costs a turn. A queued
  delivery (`delivery: 'queue'`) may avoid it by letting the compaction run at the
  first human prompt instead; not tested.
- A fork has no parent, so the `fork → source` relation must be stored by the app.
  That is the one piece OpenCode cannot own.


## Decisions

- Choice is made **at fork time**, as two actions rather than a dialog: fork with
  history, or fork summarised. The simple action always completes (repo wizard rule).
- Entry points for a human-started direct chat: participants roster first, `@mention`
  later. Both create a fork, not a delegated child.
- Reporting is the load-bearing part: an unforked thread's parent hears everything; a
  fork's parent hears a summary when the fork sends one.
- Later: let the parent agent search its forks for detail without loading whole
  transcripts. That needs an index over fork transcripts, not just the link.
- Prompt-level nudge worth trying independently: instruct the lead not to reply when a
  subagent report has nothing to act on. It reduces noise but cannot be guaranteed.

## Open questions

- Report format and cadence: one summary per fork run, or only when the fork's agent
  chooses to report?
- What a fork does when its source session is deleted: keep running unlinked, or mark
  the report path as unavailable?
- Whether a fork should be able to report to more than one source (review forks).
