# Cost notes

Measurements and follow-ups from the 2026-12 cost review. The rule lives in
`AGENTS.md` (*Where work runs*); this file holds the numbers and the parked work.

## How a turn is priced

A turn bills the session's whole context, cached at ~1/5 of the input rate
($0.03 vs $0.15 per 1M). Output is ~$0.60 per 1M, so a turn's *output* is
almost never the cost — the context is.

Measured, week of 2026-11-30: 98.4% cache hit rate, 54.5M uncached tokens
($8.17) against 3,339M cached. Caching already saved ~$400 that week; there is
nothing left to win there. Cache misses cluster at the first turn after a
compaction, and after an instruction file changes mid-session.

## What the levers were worth (same week)

| Lever | Measured |
|---|---|
| Concurrent long chats | $10.25 in a 105-minute burst, 91% in 3 main chats; the scheduled-session feature itself $0.91 |
| UI edits done in the coordinating chat | 1,294 at $0.0134 vs 166 in a subagent at $0.0044 |
| Gate runs | ~652 gate-family + ~430 reuse-family turns/week; 91% alone in their turn; 58% on an unchanged tree |
| Compaction ceiling | reverted at the user's decision to `buffer` 35% (650k of 1M) |

## Delegation threshold

Delegating is cheaper once the job needs two or more mechanical turns in a large
chat. In cached dollars, with the subagent's first turn at full price:

```
N* = 1 + 5 * C_sub / (C_main - C_sub)
```

| C_main | C_sub | Delegate from |
|---|---|---|
| 300k | 20k | N ≈ 1.4 |
| 300k | 40k | N ≈ 1.8 |
| 50k | 20k | N ≈ 4.3 |

Robust to a subagent being slow (its turns cost ~15× less). Not robust to it
being wrong — that is why the worker returns a diff. The brief points at files,
it does not paste them.

## Parked until 0.7.0 is tested

**Scheduled sessions should run and discard.** A scheduled run resumes
`lastSessionID`, so every run pays for that session's whole context, and
`sessionRotationDays: null` (the default) never rotates. The plumbing exists —
`port.removeSession`, `runner.prune()`, `schedule_runs.retiredAt/prunedAt` — the
policy does not:

1. Default `sessionRotationDays` to 1 day (or make `null` mean fresh per run).
2. Delete the session once its report is recorded, when the run was fresh —
   currently only a *failed* fresh run is deleted (`runner.ts`, the `catch`).
3. Keep `prune()` for retention on retired sessions; it is written but never
   reached because nothing retires.
4. Keep the last N sessions rather than every one, so a failed report can still
   be inspected.

Pruning is disk hygiene, not spend: the tokens are billed while the session is
live. The saving comes from the fresh session. The run's outcome survives in
`schedule_runs`; only the transcript is lost.

## Baseline for the 0.7.0 comparison

Captured 2026-12-04, before upgrading. Re-run the same join over the next 39
commits and compare, because a cheaper turn that needs more turns shows up in
`$/commit`, not `$/turn`:

```
39 commits   $57.09   5,296 turns   $1.46/commit   136 turns/commit
```

JSON: `%LOCALAPPDATA%\Temp\opencode\baseline-0.7.0.json` (temp — re-capture if
it is gone). Watch first-run gate failures, `turns/commit`, and rework (the next
commit touching the same files) alongside cost.
