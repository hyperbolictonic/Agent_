# Cost notes

Measurements and follow-ups from the 2026-12 cost review. The rule lives in
`AGENTS.md` (_Where work runs_); this file holds the numbers and the parked work.

## How a turn is priced

DeepSeek V4.1 Flash list price (Console, 60% off): input **$0.12/M**, output
**$0.48/M**, cached read **$0.0024/M** (2% of input), no cached-write charge
listed.

A turn does not bill its whole context at the cached rate. Fitting the observed
$0.0134 at ~330k context:

```
220k cache_read @ $0.0024/M + 110k fresh @ $0.12/M = $0.0137
```

so roughly two thirds of the prefix is served from cache and one third is
rewritten each turn — **r_eff ≈ 0.34**, not 0.02. The working rule:

```
cost of a turn ≈ context × 0.34 × input rate      (≈ $0.041 per 1M of context)
```

The database's `cache.read` is **not** the billed cached fraction: read literally
it implies a week costing ~$20 rather than the ~$150 actually charged. Trust the
per-request cost in the usage payload, not the DB.

**Peak pricing.** Go bills peak hours above off-peak, so identical work costs
more at some times of day. Every figure in this file is a blend of both. Before
comparing two weeks — or before/after a workflow change — weigh the peak share,
or a run of daytime work reads as an expensive regression. Scheduled and
background runs should be placed off-peak, and the schedule estimate should
account for the peak window.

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

## Not yet taken: deterministic schedules as scripts

The largest remaining saving is to stop running a model at all for deterministic
work. If a schedule's prompt is really "fetch this, parse it, format it, report
it", the agent can write a small script once, the user confirms it, and every
later run executes the script with **zero model tokens**. The prompt stays the
intent; the script is the compiled implementation, with a hash and version
recorded per run.

This is a bigger feature than the session policy because it needs a storage
location, a runtime, edit/version confirmation, and a fallback story for script
failures. The design and acceptance criteria are in
`docs/ideas/schedules-roadmap.md` (phase 6). It should not be silent: converting a
prompt to code, or changing that code, is a user-visible decision.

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
