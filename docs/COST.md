# Cost notes

Measurements and follow-ups from the 2026-12 cost review. The rule lives in
`AGENTS.md` (_Where work runs_); this file holds the numbers and the parked work.

## How a turn is priced

A turn bills the session's whole context, cached at ~1/5 of the input rate
($0.03 vs $0.15 per 1M). Output is ~$0.60 per 1M, so a turn's _output_ is
almost never the cost — the context is.

Measured, week of 2026-11-30: 98.4% cache hit rate, 54.5M uncached tokens
($8.17) against 3,339M cached. Caching already saved ~$400 that week; there is
nothing left to win there. Cache misses cluster at the first turn after a
compaction, and after an instruction file changes mid-session.

## What the levers were worth (same week)

| Lever                                  | Measured                                                                                           |
| -------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Concurrent long chats                  | $10.25 in a 105-minute burst, 91% in 3 main chats; the scheduled-session feature itself $0.91      |
| UI edits done in the coordinating chat | 1,294 at $0.0134 vs 166 in a subagent at $0.0044                                                   |
| Gate runs                              | ~652 gate-family + ~430 reuse-family turns/week; 91% alone in their turn; 58% on an unchanged tree |
| Compaction ceiling                     | reverted at the user's decision to `buffer` 35% (650k of 1M)                                       |

## Delegation threshold

Delegating is cheaper once the job needs two or more mechanical turns in a large
chat. In cached dollars, with the subagent's first turn at full price:

```
N* = 1 + 5 * C_sub / (C_main - C_sub)
```

| C_main | C_sub | Delegate from |
| ------ | ----- | ------------- |
| 300k   | 20k   | N ≈ 1.4       |
| 300k   | 40k   | N ≈ 1.8       |
| 50k    | 20k   | N ≈ 4.3       |

Robust to a subagent being slow (its turns cost ~15× less). Not robust to it
being wrong — that is why the worker returns a diff. The brief points at files,
it does not paste them.

## Scheduled sessions

**Shipped.** A schedule runs in its own session, and that session is where the
cost accumulates. The default is now **fresh every run** (`sessionRotationDays:
0`): the run reads only its own prompt, so spend stays flat and does not pay for
history. `null` keeps one session for prompts that genuinely build on earlier
runs, and a positive number rotates after that many days.

- The form offers **Every run (cheapest) / Keep one session / 7 / 30 / 90 days**;
  new schedules default to every run.
- Retention keeps the active session plus the last N retired transcripts for
  inspection and prunes the rest. The run rows stay in `schedule_runs`; pruning
  only removes the transcript.
- Why fresh wins: provider cache is short-lived (about 5 minutes). An hourly or
  daily schedule resumes a cold session, so reusing it bills the whole history at
  the uncached input rate. A fresh run bills only the fixed prompt. For a cadence
  under 5 minutes the cache stays warm, so reuse can be cheaper — that is the only
  case where **Keep one session** is the economical choice.
- Every run now records `cost`, `inputTokens`, `outputTokens` and
  `cachedTokens` from OpenCode's assistant messages in `schedule_runs`.
- The create dialog estimates **per run** and **per month** before saving:
  history first (average of the agent's latest 20 priced runs), then the model's
  standard price tier with a 12k-token base prompt, 500 output tokens, and cache
  only for sub-5-minute cadences. A message report's target turn is excluded and
  called out separately.

Pruning is disk hygiene, not spend: the tokens are billed while the session is
live. The saving comes from the fresh session. The run's outcome survives in
`schedule_runs`; only the transcript is lost.

The remaining follow-up is a **warm mode for sub-5-minute schedules**: reuse only
while the last run is inside the cache window and the session is still small,
then start fresh. It is not implemented because the fresh default is cheaper for
all normal cadences; add it if frequent schedules become common.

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
